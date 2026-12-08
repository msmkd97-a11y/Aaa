import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  buildNotifications,
  buildStoryGroups,
  buildThreads,
  ensureDataDirs,
  generateAvatarSvg,
  getUploadsDir,
  hashPassword,
  loadDb,
  saveDb,
  signSessionToken,
  toAuthUser,
  toCommentDTO,
  toDirectMessageDTO,
  toPostDTO,
  toPublicUser,
  toReelDTO,
  verifyPassword,
  verifySessionToken,
  type UserRecord,
} from './server/db.ts';
import type { CommentDTO } from './src/types.ts';

const PORT = 3000;
const typingTimestamps = new Map<string, number>();

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function getRequestUser(req: Request): UserRecord | null {
  const db = loadDb();
  let token: string | null = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies.kadr_session || null;
  }
  const uid = verifySessionToken(token);
  if (!uid) return null;
  return db.users.find((u) => u.id === uid) || null;
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie('kadr_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24 * 30,
    path: '/',
  });
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = getRequestUser(req);
  if (!user) {
    res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
    return;
  }
  (req as Request & { currentUser: UserRecord }).currentUser = user;
  next();
}

function getAuthedUser(req: Request): UserRecord {
  return (req as Request & { currentUser: UserRecord }).currentUser;
}

async function startServer() {
  ensureDataDirs();
  loadDb();

  const app = express();
  app.use(express.json({ limit: '35mb' }));

  // Serve uploaded user media
  app.use('/uploads', express.static(getUploadsDir()));

  // Dynamic crisp SVG avatars
  app.get('/api/avatar/:username', (req, res) => {
    const db = loadDb();
    const uname = decodeURIComponent(req.params.username);
    const user = db.users.find((u) => u.username.toLowerCase() === uname.toLowerCase());
    const svg = generateAvatarSvg(uname, user?.fullName || uname);
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(svg);
  });

  // Upload image/video from client canvas or file picker
  app.post('/api/upload', requireAuth, (req, res) => {
    const { dataUrl } = req.body as { dataUrl?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Fayl maʼlumoti topilmadi' });
      return;
    }

    const match = /^data:(image\/(jpeg|jpg|png|webp|gif)|video\/(mp4|webm|quicktime|ogg));base64,(.+)$/i.exec(
      dataUrl
    );
    if (!match) {
      res.status(400).json({ error: 'Qo‘llab-quvvatlanmaydigan fayl formati' });
      return;
    }

    const mime = match[1].toLowerCase();
    const base64Data = match[4];
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length > 25 * 1024 * 1024) {
      res.status(400).json({ error: 'Fayl hajmi 25 MB dan oshmasligi kerak' });
      return;
    }

    let ext = 'jpg';
    if (mime.includes('png')) ext = 'png';
    else if (mime.includes('webp')) ext = 'webp';
    else if (mime.includes('gif')) ext = 'gif';
    else if (mime.includes('mp4')) ext = 'mp4';
    else if (mime.includes('webm')) ext = 'webm';
    else if (mime.includes('quicktime')) ext = 'mov';
    else if (mime.includes('ogg')) ext = 'ogv';

    const filename = `${crypto.randomUUID()}.${ext}`;
    const filePath = path.join(getUploadsDir(), filename);
    fs.writeFileSync(filePath, buffer);
    res.json({ url: `/uploads/${filename}`, type: mime.startsWith('video/') ? 'video' : 'image' });
  });

  // Auth routes
  app.post('/api/auth/register', (req, res) => {
    const { username, fullName, email, password } = req.body as {
      username?: string;
      fullName?: string;
      email?: string;
      password?: string;
    };

    const cleanUsername = (username || '').trim().toLowerCase().replace(/^@/, '');
    const cleanFullName = (fullName || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!/^[a-z0-9_.]{3,24}$/.test(cleanUsername)) {
      res.status(400).json({
        error: 'Username 3–24 ta kichik lotin harf, raqam, "_" yoki "." dan iborat bo‘lishi kerak',
      });
      return;
    }
    if (cleanFullName.length < 2 || cleanFullName.length > 50) {
      res.status(400).json({ error: 'Ism-familiya 2–50 belgi bo‘lishi kerak' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'To‘g‘ri email manzil kiriting' });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ error: 'Parol kamida 6 ta belgidan iborat bo‘lishi kerak' });
      return;
    }

    const db = loadDb();
    if (db.users.some((u) => u.username === cleanUsername)) {
      res.status(409).json({ error: 'Bu username allaqachon band qilingan' });
      return;
    }
    if (db.users.some((u) => u.email === cleanEmail)) {
      res.status(409).json({ error: 'Bu email bilan akkaunt allaqachon mavjud' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const newUser: UserRecord = {
      id: `u_${crypto.randomUUID().slice(0, 8)}`,
      username: cleanUsername,
      fullName: cleanFullName,
      email: cleanEmail,
      bio: '',
      website: '',
      avatarUrl: `/api/avatar/${encodeURIComponent(cleanUsername)}`,
      isVerified: false,
      isPrivate: false,
      passwordHash: hash,
      salt,
      followers: [],
      following: ['u_azizbek', 'u_madina'],
      savedPosts: [],
      savedReels: [],
      createdAt: Date.now(),
    };

    for (const targetId of ['u_azizbek', 'u_madina']) {
      const target = db.users.find((u) => u.id === targetId);
      if (target && !target.followers.includes(newUser.id)) {
        target.followers.push(newUser.id);
      }
    }

    db.users.push(newUser);
    saveDb(db);

    const token = signSessionToken(newUser.id);
    setSessionCookie(res, token);
    res.status(201).json({ user: toAuthUser(newUser, db), token });
  });

  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    const cleanId = (identifier || '').trim().toLowerCase().replace(/^@/, '');
    if (!cleanId || !password) {
      res.status(400).json({ error: 'Email/username va parolni kiriting' });
      return;
    }

    const db = loadDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === cleanId || u.username.toLowerCase() === cleanId
    );
    if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
      res.status(401).json({ error: 'Login yoki parol noto‘g‘ri' });
      return;
    }

    const token = signSessionToken(user.id);
    setSessionCookie(res, token);
    res.json({ user: toAuthUser(user, db), token });
  });

  app.post('/api/auth/demo-login', (req, res) => {
    const { username } = req.body as { username?: string };
    const db = loadDb();
    const target =
      db.users.find((u) => u.username === (username || 'azizbek_photo')) || db.users[0];
    if (!target) {
      res.status(404).json({ error: 'Demo foydalanuvchi topilmadi' });
      return;
    }
    const token = signSessionToken(target.id);
    setSessionCookie(res, token);
    res.json({ user: toAuthUser(target, db), token });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const { email } = req.body as { email?: string };
    const cleanEmail = (email || '').trim().toLowerCase();
    const db = loadDb();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      res.status(404).json({ error: 'Ushbu email bilan ro‘yxatdan o‘tgan akkaunt topilmadi' });
      return;
    }
    const code = String(crypto.randomInt(100000, 999999));
    user.resetCode = code;
    user.resetCodeExpiresAt = Date.now() + 15 * 60 * 1000;
    saveDb(db);
    res.json({
      message: 'Tiklash kodi yaratildi (15 daqiqa amal qiladi)',
      verificationCode: code,
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const { email, code, newPassword } = req.body as {
      email?: string;
      code?: string;
      newPassword?: string;
    };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'Yangi parol kamida 6 ta belgidan iborat bo‘lishi kerak' });
      return;
    }
    const db = loadDb();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (
      !user ||
      !user.resetCode ||
      user.resetCode !== (code || '').trim() ||
      !user.resetCodeExpiresAt ||
      Date.now() > user.resetCodeExpiresAt
    ) {
      res.status(400).json({ error: 'Tiklash kodi noto‘g‘ri yoki muddati tugagan' });
      return;
    }

    const { hash, salt } = hashPassword(newPassword);
    user.passwordHash = hash;
    user.salt = salt;
    delete user.resetCode;
    delete user.resetCodeExpiresAt;
    saveDb(db);

    const token = signSessionToken(user.id);
    setSessionCookie(res, token);
    res.json({ user: toAuthUser(user, db), token });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = getRequestUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sessiya faol emas' });
      return;
    }
    const db = loadDb();
    res.json({ user: toAuthUser(user, db) });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie('kadr_session', { path: '/' });
    res.json({ ok: true });
  });

  // Stories
  app.get('/api/stories', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    res.json({ groups: buildStoryGroups(db, viewer) });
  });

  app.post('/api/stories', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const { mediaUrl, mediaType, caption, filter } = req.body as {
      mediaUrl?: string;
      mediaType?: 'image' | 'video';
      caption?: string;
      filter?: string;
    };
    if (!mediaUrl) {
      res.status(400).json({ error: 'Media URL kiritilmagan' });
      return;
    }
    const db = loadDb();
    const now = Date.now();
    db.stories.push({
      id: `s_${crypto.randomUUID().slice(0, 8)}`,
      userId: viewer.id,
      mediaUrl,
      mediaType: mediaType === 'video' ? 'video' : 'image',
      caption: (caption || '').trim().slice(0, 200),
      filter: filter || 'none',
      viewedBy: [viewer.id],
      createdAt: now,
      expiresAt: now + 24 * 60 * 60 * 1000,
    });
    saveDb(db);
    res.status(201).json({ groups: buildStoryGroups(db, viewer) });
  });

  app.post('/api/stories/:id/view', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const story = db.stories.find((s) => s.id === req.params.id);
    if (!story) {
      res.status(404).json({ error: 'Hikoya topilmadi' });
      return;
    }
    if (!story.viewedBy.includes(viewer.id)) {
      story.viewedBy.push(viewer.id);
      saveDb(db);
    }
    res.json({ ok: true });
  });

  app.post('/api/stories/:id/react', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const { text } = req.body as { text?: string };
    const db = loadDb();
    const story = db.stories.find((s) => s.id === req.params.id);
    if (!story) {
      res.status(404).json({ error: 'Hikoya topilmadi' });
      return;
    }
    if (story.userId !== viewer.id) {
      const replyText = (text || '❤️').trim().slice(0, 300);
      db.messages.push({
        id: `msg_${crypto.randomUUID().slice(0, 8)}`,
        senderId: viewer.id,
        recipientId: story.userId,
        text: `Hikoyangizga javob: ${replyText}`,
        likedBy: [],
        read: false,
        createdAt: Date.now(),
      });
      db.notifications.push({
        id: `n_${crypto.randomUUID().slice(0, 8)}`,
        userId: story.userId,
        actorId: viewer.id,
        type: 'story_react',
        text: `hikoyangizga munosabat bildirdi: ${replyText}`,
        read: false,
        createdAt: Date.now(),
      });
      saveDb(db);
    }
    res.json({ ok: true });
  });

  app.delete('/api/stories/:id', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const idx = db.stories.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Hikoya topilmadi' });
      return;
    }
    if (db.stories[idx].userId !== viewer.id) {
      res.status(403).json({ error: 'Ruxsat yo‘q' });
      return;
    }
    db.stories.splice(idx, 1);
    saveDb(db);
    res.json({ groups: buildStoryGroups(db, viewer) });
  });

  // Posts feed & explore
  app.get('/api/posts', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const cursor = Math.max(0, Number(req.query.cursor || 0));
    const limit = Math.min(20, Math.max(1, Number(req.query.limit || 4)));
    const mode = req.query.mode === 'following' ? 'following' : 'all';

    let list = [...db.posts].sort((a, b) => b.createdAt - a.createdAt);
    if (mode === 'following') {
      list = list.filter(
        (p) => p.userId === viewer.id || viewer.following.includes(p.userId)
      );
    } else {
      list = list.filter((p) => {
        if (p.userId === viewer.id || viewer.following.includes(p.userId)) return true;
        const author = db.users.find((u) => u.id === p.userId);
        return !author?.isPrivate;
      });
    }

    const slice = list.slice(cursor, cursor + limit);
    const posts = slice
      .map((p) => toPostDTO(p, db, viewer))
      .filter((p): p is NonNullable<typeof p> => p !== null);

    res.json({
      posts,
      nextCursor: cursor + slice.length,
      hasMore: cursor + slice.length < list.length,
    });
  });

  app.get('/api/posts/explore', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const category = typeof req.query.category === 'string' ? req.query.category : 'Barchasi';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let postList = db.posts.filter((p) => {
      const author = db.users.find((u) => u.id === p.userId);
      if (!author) return false;
      if (author.isPrivate && p.userId !== viewer.id && !viewer.following.includes(p.userId)) {
        return false;
      }
      if (category !== 'Barchasi' && p.category !== category) return false;
      if (q) {
        const hay = `${p.caption} ${p.location} ${author.username} ${author.fullName}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    postList = [...postList].sort((a, b) => b.createdAt - a.createdAt);
    const posts = postList
      .map((p) => toPostDTO(p, db, viewer))
      .filter((p): p is NonNullable<typeof p> => p !== null);

    const reelList = db.reels.filter((r) => {
      const author = db.users.find((u) => u.id === r.userId);
      if (!author) return false;
      if (author.isPrivate && r.userId !== viewer.id && !viewer.following.includes(r.userId)) {
        return false;
      }
      if (category !== 'Barchasi' && r.category !== category) return false;
      if (q) {
        const hay = `${r.caption} ${r.audioName} ${author.username} ${author.fullName}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    const reels = [...reelList]
      .sort((a, b) => b.viewsCount - a.viewsCount)
      .map((r) => toReelDTO(r, db, viewer))
      .filter((r): r is NonNullable<typeof r> => r !== null);

    res.json({ posts, reels });
  });

  app.get('/api/posts/:id', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post topilmadi' });
      return;
    }
    const postDTO = toPostDTO(post, db, viewer);
    const allComments = db.comments
      .filter((c) => c.postId === post.id)
      .sort((a, b) => a.createdAt - b.createdAt);

    const commentMap = new Map<string, CommentDTO>();
    const roots: CommentDTO[] = [];
    for (const c of allComments) {
      const dto = toCommentDTO(c, db, viewer.id);
      if (!dto) continue;
      dto.replies = [];
      commentMap.set(dto.id, dto);
    }
    for (const dto of commentMap.values()) {
      if (dto.parentId && commentMap.has(dto.parentId)) {
        commentMap.get(dto.parentId)!.replies!.push(dto);
      } else {
        roots.push(dto);
      }
    }

    res.json({ post: postDTO, comments: roots });
  });

  app.post('/api/posts', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const { media, caption, location, category } = req.body as {
      media?: {
        url: string;
        type: 'image' | 'video';
        aspectRatio?: '1:1' | '4:5' | '16:9' | '3:4' | '4:3';
        filter?: string;
      }[];
      caption?: string;
      location?: string;
      category?: string;
    };

    if (!Array.isArray(media) || media.length === 0 || media.length > 10) {
      res.status(400).json({ error: 'Kamida 1 ta va ko‘pi bilan 10 ta media kerak' });
      return;
    }

    const db = loadDb();
    const newPost = {
      id: `p_${crypto.randomUUID().slice(0, 8)}`,
      userId: viewer.id,
      media: media.map((m) => ({
        id: `m_${crypto.randomUUID().slice(0, 8)}`,
        url: m.url,
        type: m.type === 'video' ? ('video' as const) : ('image' as const),
        aspectRatio: m.aspectRatio || '1:1',
        filter: m.filter || 'Asl',
      })),
      caption: (caption || '').trim().slice(0, 2200),
      location: (location || '').trim().slice(0, 120),
      category: (category || 'Barchasi').trim(),
      likes: [],
      createdAt: Date.now(),
    };

    db.posts.unshift(newPost);
    saveDb(db);
    res.status(201).json({ post: toPostDTO(newPost, db, viewer) });
  });

  app.patch('/api/posts/:id', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post topilmadi' });
      return;
    }
    if (post.userId !== viewer.id) {
      res.status(403).json({ error: 'Faqat o‘z postingizni tahrirlay olasiz' });
      return;
    }
    const { caption, location } = req.body as { caption?: string; location?: string };
    if (typeof caption === 'string') post.caption = caption.trim().slice(0, 2200);
    if (typeof location === 'string') post.location = location.trim().slice(0, 120);
    saveDb(db);
    res.json({ post: toPostDTO(post, db, viewer) });
  });

  app.delete('/api/posts/:id', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const idx = db.posts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Post topilmadi' });
      return;
    }
    if (db.posts[idx].userId !== viewer.id) {
      res.status(403).json({ error: 'Ruxsat yo‘q' });
      return;
    }
    const postId = db.posts[idx].id;
    db.posts.splice(idx, 1);
    db.comments = db.comments.filter((c) => c.postId !== postId);
    db.notifications = db.notifications.filter((n) => n.postId !== postId);
    for (const u of db.users) {
      u.savedPosts = u.savedPosts.filter((id) => id !== postId);
    }
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/posts/:id/like', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post topilmadi' });
      return;
    }
    const idx = post.likes.indexOf(viewer.id);
    let isLiked = false;
    if (idx === -1) {
      post.likes.push(viewer.id);
      isLiked = true;
      if (post.userId !== viewer.id) {
        db.notifications.push({
          id: `n_${crypto.randomUUID().slice(0, 8)}`,
          userId: post.userId,
          actorId: viewer.id,
          type: 'like',
          postId: post.id,
          text: 'postingizga layk bosdi',
          read: false,
          createdAt: Date.now(),
        });
      }
    } else {
      post.likes.splice(idx, 1);
    }
    saveDb(db);
    res.json({ isLiked, likesCount: (post.baseLikesCount || 0) + post.likes.length });
  });

  app.post('/api/posts/:id/save', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post topilmadi' });
      return;
    }
    const userRecord = db.users.find((u) => u.id === viewer.id)!;
    const idx = userRecord.savedPosts.indexOf(post.id);
    let isSaved = false;
    if (idx === -1) {
      userRecord.savedPosts.unshift(post.id);
      isSaved = true;
    } else {
      userRecord.savedPosts.splice(idx, 1);
    }
    saveDb(db);
    res.json({ isSaved, savedPostIds: userRecord.savedPosts });
  });

  app.post('/api/posts/:id/comments', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const { text, parentId } = req.body as { text?: string; parentId?: string | null };
    const cleanText = (text || '').trim();
    if (!cleanText || cleanText.length > 500) {
      res.status(400).json({ error: 'Izoh 1–500 belgi bo‘lishi kerak' });
      return;
    }
    const db = loadDb();
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post topilmadi' });
      return;
    }
    const comment = {
      id: `c_${crypto.randomUUID().slice(0, 8)}`,
      postId: post.id,
      userId: viewer.id,
      parentId: parentId || null,
      text: cleanText,
      likes: [],
      createdAt: Date.now(),
    };
    db.comments.push(comment);
    if (post.userId !== viewer.id) {
      db.notifications.push({
        id: `n_${crypto.randomUUID().slice(0, 8)}`,
        userId: post.userId,
        actorId: viewer.id,
        type: 'comment',
        postId: post.id,
        text: cleanText,
        read: false,
        createdAt: Date.now(),
      });
    }
    saveDb(db);
    res.status(201).json({
      comment: toCommentDTO(comment, db, viewer.id),
      commentsCount: db.comments.filter((c) => c.postId === post.id).length,
    });
  });

  app.post('/api/posts/:postId/comments/:commentId/like', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const comment = db.comments.find(
      (c) => c.id === req.params.commentId && c.postId === req.params.postId
    );
    if (!comment) {
      res.status(404).json({ error: 'Izoh topilmadi' });
      return;
    }
    const idx = comment.likes.indexOf(viewer.id);
    let isLiked = false;
    if (idx === -1) {
      comment.likes.push(viewer.id);
      isLiked = true;
    } else {
      comment.likes.splice(idx, 1);
    }
    saveDb(db);
    res.json({ isLiked, likesCount: comment.likes.length });
  });

  // Reels API
  app.get('/api/reels', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const reels = [...db.reels]
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((r) => toReelDTO(r, db, viewer))
      .filter((r): r is NonNullable<typeof r> => r !== null);
    res.json({ reels });
  });

  app.post('/api/reels', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const { videoUrl, thumbnailUrl, caption, audioName, category } = req.body as {
      videoUrl?: string;
      thumbnailUrl?: string;
      caption?: string;
      audioName?: string;
      category?: string;
    };
    if (!videoUrl) {
      res.status(400).json({ error: 'Video fayl talab qilinadi' });
      return;
    }
    const db = loadDb();
    const newReel = {
      id: `r_${crypto.randomUUID().slice(0, 8)}`,
      userId: viewer.id,
      videoUrl,
      thumbnailUrl: thumbnailUrl || '/src/assets/images/story_night_sky_1796667583345.jpg',
      caption: (caption || '').trim().slice(0, 2200),
      audioName: (audioName || `${viewer.username} · Asl audio`).trim().slice(0, 120),
      category: (category || 'Barchasi').trim(),
      viewsCount: 1,
      likes: [],
      createdAt: Date.now(),
    };
    db.reels.unshift(newReel);
    saveDb(db);
    res.status(201).json({ reel: toReelDTO(newReel, db, viewer) });
  });

  app.post('/api/reels/:id/view', requireAuth, (req, res) => {
    const db = loadDb();
    const reel = db.reels.find((r) => r.id === req.params.id);
    if (!reel) {
      res.status(404).json({ error: 'Reel topilmadi' });
      return;
    }
    reel.viewsCount += 1;
    saveDb(db);
    res.json({ viewsCount: reel.viewsCount });
  });

  app.post('/api/reels/:id/like', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const reel = db.reels.find((r) => r.id === req.params.id);
    if (!reel) {
      res.status(404).json({ error: 'Reel topilmadi' });
      return;
    }
    const idx = reel.likes.indexOf(viewer.id);
    let isLiked = false;
    if (idx === -1) {
      reel.likes.push(viewer.id);
      isLiked = true;
      if (reel.userId !== viewer.id) {
        db.notifications.push({
          id: `n_${crypto.randomUUID().slice(0, 8)}`,
          userId: reel.userId,
          actorId: viewer.id,
          type: 'like',
          reelId: reel.id,
          text: 'Reels videongizni yoqtirdi',
          read: false,
          createdAt: Date.now(),
        });
      }
    } else {
      reel.likes.splice(idx, 1);
    }
    saveDb(db);
    res.json({ isLiked, likesCount: (reel.baseLikesCount || 0) + reel.likes.length });
  });

  app.post('/api/reels/:id/save', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const reel = db.reels.find((r) => r.id === req.params.id);
    if (!reel) {
      res.status(404).json({ error: 'Reel topilmadi' });
      return;
    }
    const userRecord = db.users.find((u) => u.id === viewer.id)!;
    if (!Array.isArray(userRecord.savedReels)) userRecord.savedReels = [];
    const idx = userRecord.savedReels.indexOf(reel.id);
    let isSaved = false;
    if (idx === -1) {
      userRecord.savedReels.unshift(reel.id);
      isSaved = true;
    } else {
      userRecord.savedReels.splice(idx, 1);
    }
    saveDb(db);
    res.json({ isSaved, savedReelIds: userRecord.savedReels });
  });

  app.get('/api/reels/:id/comments', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const reel = db.reels.find((r) => r.id === req.params.id);
    if (!reel) {
      res.status(404).json({ error: 'Reel topilmadi' });
      return;
    }
    const list = db.comments
      .filter((c) => c.reelId === reel.id)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((c) => toCommentDTO(c, db, viewer.id))
      .filter((c): c is CommentDTO => c !== null);
    res.json({ comments: list });
  });

  app.post('/api/reels/:id/comments', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const { text } = req.body as { text?: string };
    const cleanText = (text || '').trim();
    if (!cleanText || cleanText.length > 500) {
      res.status(400).json({ error: 'Izoh 1–500 belgi bo‘lishi kerak' });
      return;
    }
    const db = loadDb();
    const reel = db.reels.find((r) => r.id === req.params.id);
    if (!reel) {
      res.status(404).json({ error: 'Reel topilmadi' });
      return;
    }
    const comment = {
      id: `c_${crypto.randomUUID().slice(0, 8)}`,
      reelId: reel.id,
      userId: viewer.id,
      parentId: null,
      text: cleanText,
      likes: [],
      createdAt: Date.now(),
    };
    db.comments.push(comment);
    if (reel.userId !== viewer.id) {
      db.notifications.push({
        id: `n_${crypto.randomUUID().slice(0, 8)}`,
        userId: reel.userId,
        actorId: viewer.id,
        type: 'comment',
        reelId: reel.id,
        text: cleanText,
        read: false,
        createdAt: Date.now(),
      });
    }
    saveDb(db);
    res.status(201).json({
      comment: toCommentDTO(comment, db, viewer.id),
      commentsCount: db.comments.filter((c) => c.reelId === reel.id).length,
    });
  });

  app.post('/api/reels/:reelId/comments/:commentId/like', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const comment = db.comments.find(
      (c) => c.id === req.params.commentId && c.reelId === req.params.reelId
    );
    if (!comment) {
      res.status(404).json({ error: 'Izoh topilmadi' });
      return;
    }
    const idx = comment.likes.indexOf(viewer.id);
    let isLiked = false;
    if (idx === -1) {
      comment.likes.push(viewer.id);
      isLiked = true;
    } else {
      comment.likes.splice(idx, 1);
    }
    saveDb(db);
    res.json({ isLiked, likesCount: comment.likes.length });
  });

  app.delete('/api/reels/:id', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const idx = db.reels.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Reel topilmadi' });
      return;
    }
    if (db.reels[idx].userId !== viewer.id) {
      res.status(403).json({ error: 'Ruxsat yo‘q' });
      return;
    }
    const reelId = db.reels[idx].id;
    db.reels.splice(idx, 1);
    db.comments = db.comments.filter((c) => c.reelId !== reelId);
    db.notifications = db.notifications.filter((n) => n.reelId !== reelId);
    for (const u of db.users) {
      u.savedReels = (u.savedReels || []).filter((id) => id !== reelId);
    }
    saveDb(db);
    res.json({ ok: true });
  });

  // Users & Social Graph
  app.get('/api/users/search', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const db = loadDb();
    const matches = db.users
      .filter((u) => {
        if (!q) return u.id !== viewer.id;
        return (
          u.username.toLowerCase().includes(q) ||
          u.fullName.toLowerCase().includes(q)
        );
      })
      .slice(0, 15)
      .map((u) => toPublicUser(u, db, viewer.id));
    res.json({ users: matches });
  });

  app.get('/api/users/suggestions', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const suggestions = db.users
      .filter((u) => u.id !== viewer.id && !viewer.following.includes(u.id))
      .slice(0, 5)
      .map((u) => toPublicUser(u, db, viewer.id));
    res.json({ users: suggestions });
  });

  app.put('/api/users/me', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const { fullName, username, bio, website, avatarUrl, isPrivate } = req.body as {
      fullName?: string;
      username?: string;
      bio?: string;
      website?: string;
      avatarUrl?: string;
      isPrivate?: boolean;
    };

    const db = loadDb();
    const user = db.users.find((u) => u.id === viewer.id)!;

    if (typeof username === 'string') {
      const cleanU = username.trim().toLowerCase().replace(/^@/, '');
      if (!/^[a-z0-9_.]{3,24}$/.test(cleanU)) {
        res.status(400).json({ error: 'Username formati noto‘g‘ri' });
        return;
      }
      if (cleanU !== user.username && db.users.some((u) => u.username === cleanU)) {
        res.status(409).json({ error: 'Bu username band' });
        return;
      }
      user.username = cleanU;
    }
    if (typeof fullName === 'string' && fullName.trim().length >= 2) {
      user.fullName = fullName.trim().slice(0, 50);
    }
    if (typeof bio === 'string') user.bio = bio.trim().slice(0, 180);
    if (typeof website === 'string') user.website = website.trim().slice(0, 120);
    if (typeof avatarUrl === 'string' && avatarUrl.trim()) user.avatarUrl = avatarUrl.trim();
    if (typeof isPrivate === 'boolean') user.isPrivate = isPrivate;

    saveDb(db);
    res.json({ user: toAuthUser(user, db) });
  });

  app.get('/api/users/:username', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const target = db.users.find(
      (u) => u.username.toLowerCase() === req.params.username.toLowerCase()
    );
    if (!target) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
      return;
    }

    const canSeePosts =
      !target.isPrivate ||
      target.id === viewer.id ||
      target.followers.includes(viewer.id);

    const posts = canSeePosts
      ? db.posts
          .filter((p) => p.userId === target.id)
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((p) => toPostDTO(p, db, viewer))
          .filter((p): p is NonNullable<typeof p> => p !== null)
      : [];

    const reels = canSeePosts
      ? db.reels
          .filter((r) => r.userId === target.id)
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((r) => toReelDTO(r, db, viewer))
          .filter((r): r is NonNullable<typeof r> => r !== null)
      : [];

    const savedPosts =
      target.id === viewer.id
        ? target.savedPosts
            .map((pid) => db.posts.find((p) => p.id === pid))
            .filter((p): p is NonNullable<typeof p> => Boolean(p))
            .map((p) => toPostDTO(p, db, viewer))
            .filter((p): p is NonNullable<typeof p> => p !== null)
        : [];

    const savedReels =
      target.id === viewer.id
        ? (target.savedReels || [])
            .map((rid) => db.reels.find((r) => r.id === rid))
            .filter((r): r is NonNullable<typeof r> => Boolean(r))
            .map((r) => toReelDTO(r, db, viewer))
            .filter((r): r is NonNullable<typeof r> => r !== null)
        : [];

    res.json({
      profile: toPublicUser(target, db, viewer.id),
      posts,
      reels,
      savedPosts,
      savedReels,
    });
  });

  app.post('/api/users/:id/follow', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    if (viewer.id === req.params.id) {
      res.status(400).json({ error: 'O‘zingizga obuna bo‘la olmaysiz' });
      return;
    }
    const db = loadDb();
    const me = db.users.find((u) => u.id === viewer.id)!;
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
      return;
    }

    const idx = me.following.indexOf(target.id);
    let isFollowing = false;
    if (idx === -1) {
      me.following.push(target.id);
      if (!target.followers.includes(me.id)) target.followers.push(me.id);
      isFollowing = true;
      db.notifications.push({
        id: `n_${crypto.randomUUID().slice(0, 8)}`,
        userId: target.id,
        actorId: me.id,
        type: 'follow',
        text: 'sizga obuna bo‘ldi',
        read: false,
        createdAt: Date.now(),
      });
    } else {
      me.following.splice(idx, 1);
      target.followers = target.followers.filter((id) => id !== me.id);
    }
    saveDb(db);
    res.json({
      isFollowing,
      followersCount: (target.baseFollowersCount || 0) + target.followers.length,
      followingIds: me.following,
    });
  });

  app.get('/api/users/:id/followers', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Topilmadi' });
      return;
    }
    const list = target.followers
      .map((id) => db.users.find((u) => u.id === id))
      .filter((u): u is UserRecord => Boolean(u))
      .map((u) => toPublicUser(u, db, viewer.id));
    res.json({ users: list });
  });

  app.get('/api/users/:id/following', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Topilmadi' });
      return;
    }
    const list = target.following
      .map((id) => db.users.find((u) => u.id === id))
      .filter((u): u is UserRecord => Boolean(u))
      .map((u) => toPublicUser(u, db, viewer.id));
    res.json({ users: list });
  });

  // Notifications
  app.get('/api/notifications', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    res.json({ notifications: buildNotifications(db, viewer.id) });
  });

  app.post('/api/notifications/read-all', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    for (const n of db.notifications) {
      if (n.userId === viewer.id) n.read = true;
    }
    saveDb(db);
    res.json({ ok: true });
  });

  // Direct Messages
  app.get('/api/messages/threads', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    res.json({ threads: buildThreads(db, viewer.id) });
  });

  app.post('/api/messages/threads/:otherUserId/typing', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const key = `${viewer.id}->${req.params.otherUserId}`;
    typingTimestamps.set(key, Date.now());
    res.json({ ok: true });
  });

  app.get('/api/messages/threads/:otherUserId', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const otherId = req.params.otherUserId;
    const db = loadDb();
    const other = db.users.find((u) => u.id === otherId);
    if (!other) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
      return;
    }
    let changed = false;
    const messages = db.messages
      .filter(
        (m) =>
          (m.senderId === viewer.id && m.recipientId === otherId) ||
          (m.senderId === otherId && m.recipientId === viewer.id)
      )
      .sort((a, b) => a.createdAt - b.createdAt);

    for (const m of messages) {
      if (m.recipientId === viewer.id && !m.read) {
        m.read = true;
        changed = true;
      }
    }
    if (changed) saveDb(db);

    const lastTypingAt = typingTimestamps.get(`${otherId}->${viewer.id}`) || 0;
    const isOtherTyping = Date.now() - lastTypingAt < 4000;

    res.json({
      participant: toPublicUser(other, db, viewer.id),
      messages: messages.map((m) => toDirectMessageDTO(m, db, viewer.id)),
      isOtherTyping,
    });
  });

  app.post('/api/messages/threads/:otherUserId', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const otherId = req.params.otherUserId;
    const { text, imageUrl, sharedPostId, sharedReelId } = req.body as {
      text?: string;
      imageUrl?: string;
      sharedPostId?: string;
      sharedReelId?: string;
    };
    const cleanText = (text || '').trim();
    if (!cleanText && !imageUrl && !sharedPostId && !sharedReelId) {
      res.status(400).json({ error: 'Xabar bo‘sh bo‘lmasligi kerak' });
      return;
    }
    const db = loadDb();
    const other = db.users.find((u) => u.id === otherId);
    if (!other) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
      return;
    }
    typingTimestamps.delete(`${viewer.id}->${otherId}`);
    const msg = {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      senderId: viewer.id,
      recipientId: otherId,
      text: cleanText.slice(0, 1000),
      imageUrl: imageUrl || undefined,
      sharedPostId: sharedPostId || undefined,
      sharedReelId: sharedReelId || undefined,
      likedBy: [],
      read: false,
      createdAt: Date.now(),
    };
    db.messages.push(msg);
    saveDb(db);
    res.status(201).json({ message: toDirectMessageDTO(msg, db, viewer.id) });
  });

  app.post('/api/messages/:messageId/like', requireAuth, (req, res) => {
    const viewer = getAuthedUser(req);
    const db = loadDb();
    const msg = db.messages.find((m) => m.id === req.params.messageId);
    if (!msg) {
      res.status(404).json({ error: 'Xabar topilmadi' });
      return;
    }
    const idx = msg.likedBy.indexOf(viewer.id);
    if (idx === -1) msg.likedBy.push(viewer.id);
    else msg.likedBy.splice(idx, 1);
    saveDb(db);
    res.json({ isLiked: msg.likedBy.includes(viewer.id) });
  });

  // Vite / Production static serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kadr server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
