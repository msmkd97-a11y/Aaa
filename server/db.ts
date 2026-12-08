import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AuthUser,
  CommentDTO,
  ConversationThreadDTO,
  DirectMessageDTO,
  MediaItem,
  NotificationDTO,
  PostDTO,
  PublicUser,
  ReelDTO,
  StoryGroupDTO,
} from '../src/types.ts';

export interface UserRecord {
  id: string;
  username: string;
  fullName: string;
  email: string;
  bio: string;
  website: string;
  avatarUrl: string;
  isVerified: boolean;
  isPrivate: boolean;
  passwordHash: string;
  salt: string;
  baseFollowersCount?: number;
  baseFollowingCount?: number;
  followers: string[];
  following: string[];
  savedPosts: string[];
  savedReels: string[];
  resetCode?: string;
  resetCodeExpiresAt?: number;
  createdAt: number;
}

export interface CommentRecord {
  id: string;
  postId?: string;
  reelId?: string;
  userId: string;
  parentId: string | null;
  text: string;
  likes: string[];
  createdAt: number;
}

export interface PostRecord {
  id: string;
  userId: string;
  media: MediaItem[];
  caption: string;
  location: string;
  category: string;
  likes: string[];
  baseLikesCount?: number;
  createdAt: number;
}

export interface ReelRecord {
  id: string;
  userId: string;
  videoUrl: string;
  thumbnailUrl: string;
  caption: string;
  audioName: string;
  category: string;
  viewsCount: number;
  likes: string[];
  baseLikesCount?: number;
  createdAt: number;
}

export interface StoryRecord {
  id: string;
  userId: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  filter: string;
  viewedBy: string[];
  createdAt: number;
  expiresAt: number;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  actorId: string;
  type: 'like' | 'comment' | 'follow' | 'story_react';
  postId?: string;
  reelId?: string;
  text: string;
  read: boolean;
  createdAt: number;
}

export interface MessageRecord {
  id: string;
  senderId: string;
  recipientId: string;
  text: string;
  imageUrl?: string;
  sharedPostId?: string;
  sharedReelId?: string;
  likedBy: string[];
  read: boolean;
  createdAt: number;
}

export interface DatabaseSchema {
  users: UserRecord[];
  posts: PostRecord[];
  reels: ReelRecord[];
  comments: CommentRecord[];
  stories: StoryRecord[];
  notifications: NotificationRecord[];
  messages: MessageRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'database.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update(process.cwd() + '_kadr_session_key_v1').digest('hex');

export function ensureDataDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function getUploadsDir(): string {
  ensureDataDirs();
  return UPLOADS_DIR;
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function signSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now(), exp: Date.now() + 1000 * 60 * 60 * 24 * 30 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed?.uid || (parsed.exp && Date.now() > parsed.exp)) return null;
    return parsed.uid as string;
  } catch {
    return null;
  }
}

function createInitialSeed(): DatabaseSchema {
  const now = Date.now();
  const min = 60 * 1000;
  const hr = 60 * min;

  const demoPass = hashPassword('Kadr2026!');

  const users: UserRecord[] = [
    {
      id: 'u_azizbek',
      username: 'azizbek_photo',
      fullName: 'Azizbek Karimov',
      email: 'azizbek@kadr.uz',
      bio: 'Samarqand va Toshkent bo‘ylab me’moriy fotografiya. Leica M11 · Tabiiy yorug‘lik izdoshi.',
      website: 'https://azizbek.studio',
      avatarUrl: '/api/avatar/azizbek_photo',
      isVerified: true,
      isPrivate: false,
      passwordHash: demoPass.hash,
      salt: demoPass.salt,
      baseFollowersCount: 1199995, // + 5 actual followers = 1,200,000 (1,2M)
      baseFollowingCount: 318,
      followers: ['u_madina', 'u_jasur', 'u_nilufar', 'u_temur', 'u_sardor'],
      following: ['u_madina', 'u_jasur', 'u_nilufar', 'u_temur', 'u_sardor'],
      savedPosts: ['p_2', 'p_5'],
      savedReels: ['r_2'],
      createdAt: now - 30 * 24 * hr,
    },
    {
      id: 'u_madina',
      username: 'madina.studio',
      fullName: 'Madina Alimova',
      email: 'madina@kadr.uz',
      bio: 'Art-direktor va ko‘cha uslubi fotografi. Minimalizm, interyer va vizual hikoyalar.',
      website: 'https://madina.design',
      avatarUrl: '/src/assets/images/post_street_fashion_1796667583979.jpg',
      isVerified: true,
      isPrivate: false,
      passwordHash: demoPass.hash,
      salt: demoPass.salt,
      baseFollowersCount: 15396, // + 4 = 15,400 (15,4K)
      baseFollowingCount: 245,
      followers: ['u_azizbek', 'u_jasur', 'u_nilufar', 'u_sardor'],
      following: ['u_azizbek', 'u_nilufar', 'u_temur'],
      savedPosts: ['p_1'],
      savedReels: ['r_1'],
      createdAt: now - 28 * 24 * hr,
    },
    {
      id: 'u_jasur',
      username: 'jasur.travel',
      fullName: 'Jasur Toshmatov',
      email: 'jasur@kadr.uz',
      bio: 'Tog‘lar, tonggi qahva va yo‘l xotiralari. Chimyon · Pomir · Alp tog‘lari.',
      website: '',
      avatarUrl: '/api/avatar/jasur.travel',
      isVerified: false,
      isPrivate: false,
      passwordHash: demoPass.hash,
      salt: demoPass.salt,
      baseFollowersCount: 48197, // 48,2K
      baseFollowingCount: 190,
      followers: ['u_azizbek', 'u_temur', 'u_sardor'],
      following: ['u_azizbek', 'u_madina', 'u_nilufar'],
      savedPosts: [],
      savedReels: [],
      createdAt: now - 25 * 24 * hr,
    },
    {
      id: 'u_nilufar',
      username: 'nilufar_bakes',
      fullName: 'Nilufar Rustamova',
      email: 'nilufar@kadr.uz',
      bio: 'Artizan novvoyxona va nonushta estetikasi. Har kuni yangi kruassan va espresso.',
      website: 'https://t.me/nilufarbakes',
      avatarUrl: '/api/avatar/nilufar_bakes',
      isVerified: true,
      isPrivate: false,
      passwordHash: demoPass.hash,
      salt: demoPass.salt,
      baseFollowersCount: 84296, // 84,3K
      baseFollowingCount: 412,
      followers: ['u_azizbek', 'u_madina', 'u_jasur', 'u_temur'],
      following: ['u_azizbek', 'u_madina'],
      savedPosts: ['p_1', 'p_3'],
      savedReels: [],
      createdAt: now - 22 * 24 * hr,
    },
    {
      id: 'u_temur',
      username: 'temur.dev',
      fullName: 'Temur Xolmatov',
      email: 'temur@kadr.uz',
      bio: 'Produkt dizayner & dasturchi. Ish muhiti, tungi sayohatlar va texnologiya.',
      website: 'https://temur.dev',
      avatarUrl: '/api/avatar/temur.dev',
      isVerified: false,
      isPrivate: false,
      passwordHash: demoPass.hash,
      salt: demoPass.salt,
      baseFollowersCount: 12897,
      baseFollowingCount: 280,
      followers: ['u_azizbek', 'u_madina', 'u_sardor'],
      following: ['u_azizbek', 'u_jasur', 'u_nilufar', 'u_sardor'],
      savedPosts: ['p_4'],
      savedReels: [],
      createdAt: now - 19 * 24 * hr,
    },
    {
      id: 'u_sardor',
      username: 'sardor_arch',
      fullName: 'Sardorbek Mirzayev',
      email: 'sardor@kadr.uz',
      bio: 'Me’mor va interyer kuratori. Yorug‘lik, soya va tabiiy materiallar uyg‘unligi.',
      website: '',
      avatarUrl: '/api/avatar/sardor_arch',
      isVerified: false,
      isPrivate: false,
      passwordHash: demoPass.hash,
      salt: demoPass.salt,
      baseFollowersCount: 9420,
      baseFollowingCount: 155,
      followers: ['u_azizbek', 'u_temur'],
      following: ['u_azizbek', 'u_madina', 'u_jasur'],
      savedPosts: [],
      savedReels: [],
      createdAt: now - 15 * 24 * hr,
    },
  ];

  const posts: PostRecord[] = [
    {
      id: 'p_1',
      userId: 'u_azizbek',
      media: [
        {
          id: 'm_1a',
          url: '/src/assets/images/post_samarkand_arch_1796667583334.jpg',
          type: 'image',
          aspectRatio: '1:1',
        },
        {
          id: 'm_1b',
          url: '/src/assets/images/post_minimal_studio_1796667584307.jpg',
          type: 'image',
          aspectRatio: '4:3',
          filter: 'Clarendon',
        },
      ],
      caption:
        'Oltin soatda Samarqand gumbazlari — ko‘k koshinlar va quyosh soyalarining abadiy suhbati. #samarqand #arxitektura #fotografiya',
      location: 'Samarqand, O‘zbekiston',
      category: 'Arxitektura',
      likes: ['u_madina', 'u_jasur', 'u_nilufar', 'u_temur', 'u_sardor'],
      baseLikesCount: 15395, // 15,4K
      createdAt: now - 2 * hr,
    },
    {
      id: 'p_2',
      userId: 'u_jasur',
      media: [
        {
          id: 'm_2a',
          url: '/src/assets/images/post_mountain_coffee_1796667582854.jpg',
          type: 'image',
          aspectRatio: '3:4',
        },
      ],
      caption:
        'Tonggi soat 6:15. Tog‘ tumanlari tarqalayotgan paytda issiq pour-over qahva bilan kunni boshlash boshqacha zavq. #sayohat #toglar #qahva',
      location: 'Chimyon tog‘lari',
      category: 'Sayohat',
      likes: ['u_azizbek', 'u_madina', 'u_nilufar', 'u_sardor'],
      baseLikesCount: 4210,
      createdAt: now - 5 * hr,
    },
    {
      id: 'p_3',
      userId: 'u_nilufar',
      media: [
        {
          id: 'm_3a',
          url: '/src/assets/images/post_artisan_bakery_1796667583682.jpg',
          type: 'image',
          aspectRatio: '1:1',
        },
        {
          id: 'm_3b',
          url: '/src/assets/images/post_mountain_coffee_1796667582854.jpg',
          type: 'image',
          aspectRatio: '3:4',
          filter: 'Lark',
        },
      ],
      caption:
        'Dam olish kuni nonushtasi: yangi pishirilgan sariyog‘li kruassan, o‘rmon mevalari va mayin kapuchino. @madina.studio bilan birga #taomlar #nonushta',
      location: 'Toshkent, Amir Temur xiyoboni',
      category: 'Taomlar',
      likes: ['u_azizbek', 'u_madina', 'u_temur'],
      baseLikesCount: 8920,
      createdAt: now - 9 * hr,
    },
    {
      id: 'p_4',
      userId: 'u_madina',
      media: [
        {
          id: 'm_4a',
          url: '/src/assets/images/post_street_fashion_1796667583979.jpg',
          type: 'image',
          aspectRatio: '3:4',
        },
      ],
      caption:
        'Kuzgi sayr va plyonkali kamera — har bir ko‘cha burchagi kichik bir film kadriga aylanadi. #portret #streetstyle #kadr',
      location: 'London, Marylebone',
      category: 'Portret',
      likes: ['u_azizbek', 'u_jasur', 'u_nilufar', 'u_temur', 'u_sardor'],
      baseLikesCount: 12700,
      createdAt: now - 14 * hr,
    },
    {
      id: 'p_5',
      userId: 'u_sardor',
      media: [
        {
          id: 'm_5a',
          url: '/src/assets/images/post_minimal_studio_1796667584307.jpg',
          type: 'image',
          aspectRatio: '4:3',
        },
      ],
      caption:
        'Yangi studiya loyihamiz yakunlandi: tabiiy eman yog‘ochi, gipsli devorlar va tushki quyosh nuri. #interyer #dizayn #arxitektura',
      location: 'Toshkent, Tashkent City',
      category: 'Arxitektura',
      likes: ['u_azizbek', 'u_madina', 'u_temur'],
      baseLikesCount: 3150,
      createdAt: now - 22 * hr,
    },
    {
      id: 'p_6',
      userId: 'u_temur',
      media: [
        {
          id: 'm_6a',
          url: '/src/assets/images/story_night_sky_1796667583345.jpg',
          type: 'image',
          aspectRatio: '3:4',
        },
        {
          id: 'm_6b',
          url: '/src/assets/images/post_samarkand_arch_1796667583334.jpg',
          type: 'image',
          aspectRatio: '1:1',
          filter: 'Moon',
        },
      ],
      caption:
        'Shahar shovqinidan yiroqda, yulduzlar ostida sukunat. Yangi ilova ustida ishlashdan oldin eng yaxshi dam olish. #sayohat #tun #tabiat',
      location: 'Zomin qo‘riqxonasi',
      category: 'Sayohat',
      likes: ['u_azizbek', 'u_jasur'],
      baseLikesCount: 1840,
      createdAt: now - 30 * hr,
    },
    {
      id: 'p_7',
      userId: 'u_azizbek',
      media: [
        {
          id: 'm_7a',
          url: '/src/assets/images/post_artisan_bakery_1796667583682.jpg',
          type: 'image',
          aspectRatio: '1:1',
          filter: 'Juno',
        },
      ],
      caption:
        'Samarqanddan qaytgach tonggi uchrashuv va iliq suhbat. Yaxshi kun yaxshi qahvadan boshlanadi. #toshkent #qahva',
      location: 'Toshkent, Chilonzor',
      category: 'Taomlar',
      likes: ['u_nilufar', 'u_madina'],
      baseLikesCount: 9420,
      createdAt: now - 40 * hr,
    },
    {
      id: 'p_8',
      userId: 'u_madina',
      media: [
        {
          id: 'm_8a',
          url: '/src/assets/images/post_minimal_studio_1796667584307.jpg',
          type: 'image',
          aspectRatio: '4:3',
          filter: 'Slumber',
        },
      ],
      caption:
        'Minimalist ish burchagi ilhom beradi. Yangi fotoko‘rgazma tayyorgarligi avjida. #studiya #dizayn',
      location: 'Toshkent Art Hub',
      category: 'Texnologiya',
      likes: ['u_azizbek', 'u_sardor', 'u_temur'],
      baseLikesCount: 6410,
      createdAt: now - 52 * hr,
    },
  ];

  const reels: ReelRecord[] = [
    {
      id: 'r_1',
      userId: 'u_azizbek',
      videoUrl: '/reels/reel_samarkand.mp4',
      thumbnailUrl: '/src/assets/images/post_samarkand_arch_1796667583334.jpg',
      caption:
        'Samarqandda quyosh botishi: 600 yillik naqshlar ustidagi oltin nur harakatda. Kadrni saqlab qo‘ying! #samarqand #reels #uzbekistan',
      audioName: 'Sevara Nazarkhan · Oltin Soat (Ambient Mix)',
      category: 'Arxitektura',
      viewsCount: 1240000, // 1,2M
      likes: ['u_madina', 'u_jasur', 'u_nilufar', 'u_temur'],
      baseLikesCount: 84296,
      createdAt: now - 3 * hr,
    },
    {
      id: 'r_2',
      userId: 'u_jasur',
      videoUrl: '/reels/reel_coffee.mp4',
      thumbnailUrl: '/src/assets/images/post_mountain_coffee_1796667582854.jpg',
      caption:
        'Baland tog‘larda tongni qarshi olish marosimi. Shovqin yo‘q — faqat shamol va issiq qahva hidi. #chimyon #morningroutine #sayohat',
      audioName: 'Yodgor · Tog‘ Shamoli (Acoustic)',
      category: 'Sayohat',
      viewsCount: 245300, // 245,3K
      likes: ['u_azizbek', 'u_madina'],
      baseLikesCount: 15398,
      createdAt: now - 8 * hr,
    },
    {
      id: 'r_3',
      userId: 'u_madina',
      videoUrl: '/reels/reel_street.mp4',
      thumbnailUrl: '/src/assets/images/post_street_fashion_1796667583979.jpg',
      caption:
        'Ko‘cha fotografiyasida 3 ta oltin qoida: tabiiy harakat, yumshoq soya va to‘g‘ri rakurs. To‘liq qo‘llanma izohlarda! #fotografiya #streetstyle',
      audioName: 'Madina Studio · Original Audio',
      category: 'Portret',
      viewsCount: 92400,
      likes: ['u_azizbek', 'u_nilufar', 'u_temur'],
      baseLikesCount: 7810,
      createdAt: now - 16 * hr,
    },
    {
      id: 'r_4',
      userId: 'u_temur',
      videoUrl: '/reels/reel_night.mp4',
      thumbnailUrl: '/src/assets/images/story_night_sky_1796667583345.jpg',
      caption:
        'Zomin osmoni ostida tungi timelapse: Somon yo‘li va ko‘ldagi sokin aks. #astro #zomin #tabiat',
      audioName: 'Lofi Tashkent · Night Sky Echoes',
      category: 'Sayohat',
      viewsCount: 54800,
      likes: ['u_azizbek', 'u_sardor'],
      baseLikesCount: 4120,
      createdAt: now - 26 * hr,
    },
  ];

  const comments: CommentRecord[] = [
    {
      id: 'c_1',
      postId: 'p_1',
      userId: 'u_madina',
      parentId: null,
      text: 'Yorug‘lik va soyalar balansi mukammal chiqibdi! Qaysi obyektiv bilan oldingiz?',
      likes: ['u_azizbek', 'u_sardor'],
      createdAt: now - 95 * min,
    },
    {
      id: 'c_2',
      postId: 'p_1',
      userId: 'u_azizbek',
      parentId: 'c_1',
      text: '@madina.studio Rahmat! 35mm Summilux bilan quyosh botishidan 20 daqiqa oldin suratga oldim.',
      likes: ['u_madina'],
      createdAt: now - 80 * min,
    },
    {
      id: 'c_3',
      postId: 'p_2',
      userId: 'u_azizbek',
      parentId: null,
      text: 'Bu manzarani ko‘rib darrov tog‘ga chiqqim kelib ketdi.',
      likes: ['u_jasur'],
      createdAt: now - 4 * hr,
    },
    {
      id: 'c_4',
      postId: 'p_3',
      userId: 'u_madina',
      parentId: null,
      text: 'Eng mazali kruassanlar faqat sizda!',
      likes: ['u_nilufar'],
      createdAt: now - 7 * hr,
    },
    {
      id: 'c_5',
      postId: 'p_4',
      userId: 'u_temur',
      parentId: null,
      text: 'Kadrdagi ranglar palitrasi juda tabiiy va kinematografik.',
      likes: ['u_madina'],
      createdAt: now - 11 * hr,
    },
    {
      id: 'c_6',
      reelId: 'r_1',
      userId: 'u_madina',
      parentId: null,
      text: 'Har bir kadr huddi kino kabi! Musiqasi ham juda mos tushgan.',
      likes: ['u_azizbek'],
      createdAt: now - 2 * hr,
    },
    {
      id: 'c_7',
      reelId: 'r_1',
      userId: 'u_jasur',
      parentId: null,
      text: '1,2M ko‘rish muborak bo‘lsin! Samarqand doim ilhomlantiradi.',
      likes: ['u_azizbek', 'u_nilufar'],
      createdAt: now - 70 * min,
    },
    {
      id: 'c_8',
      reelId: 'r_2',
      userId: 'u_azizbek',
      parentId: null,
      text: 'Shunaqa sokin tonglar barchaga nasib qilsin!',
      likes: ['u_jasur'],
      createdAt: now - 6 * hr,
    },
  ];

  const stories: StoryRecord[] = [
    {
      id: 's_1',
      userId: 'u_madina',
      mediaUrl: '/src/assets/images/post_street_fashion_1796667583979.jpg',
      mediaType: 'image',
      caption: 'Yangi fotosessiya jarayonidan kadr',
      filter: 'none',
      viewedBy: [],
      createdAt: now - 3 * hr,
      expiresAt: now + 21 * hr,
    },
    {
      id: 's_2',
      userId: 'u_madina',
      mediaUrl: '/src/assets/images/post_minimal_studio_1796667584307.jpg',
      mediaType: 'image',
      caption: 'Studiyada tushki yorug‘lik',
      filter: 'none',
      viewedBy: [],
      createdAt: now - 2 * hr,
      expiresAt: now + 22 * hr,
    },
    {
      id: 's_3',
      userId: 'u_jasur',
      mediaUrl: '/src/assets/images/story_night_sky_1796667583345.jpg',
      mediaType: 'image',
      caption: 'Tog‘ ko‘li bo‘yida yulduzli tun',
      filter: 'none',
      viewedBy: [],
      createdAt: now - 4 * hr,
      expiresAt: now + 20 * hr,
    },
    {
      id: 's_4',
      userId: 'u_nilufar',
      mediaUrl: '/src/assets/images/post_artisan_bakery_1796667583682.jpg',
      mediaType: 'image',
      caption: 'Ertalabki partiya tayyor!',
      filter: 'none',
      viewedBy: ['u_azizbek'],
      createdAt: now - 6 * hr,
      expiresAt: now + 18 * hr,
    },
    {
      id: 's_5',
      userId: 'u_sardor',
      mediaUrl: '/src/assets/images/post_samarkand_arch_1796667583334.jpg',
      mediaType: 'image',
      caption: 'Samarqand ilhom manbai',
      filter: 'none',
      viewedBy: [],
      createdAt: now - 1 * hr,
      expiresAt: now + 23 * hr,
    },
    {
      id: 's_6',
      userId: 'u_azizbek',
      mediaUrl: '/src/assets/images/post_mountain_coffee_1796667582854.jpg',
      mediaType: 'image',
      caption: 'Safar oldidan tonggi qahva',
      filter: 'none',
      viewedBy: ['u_azizbek'],
      createdAt: now - 5 * hr,
      expiresAt: now + 19 * hr,
    },
  ];

  const notifications: NotificationRecord[] = [
    {
      id: 'n_1',
      userId: 'u_azizbek',
      actorId: 'u_madina',
      type: 'comment',
      postId: 'p_1',
      text: 'Yorug‘lik va soyalar balansi mukammal chiqibdi!',
      read: false,
      createdAt: now - 95 * min,
    },
    {
      id: 'n_2',
      userId: 'u_azizbek',
      actorId: 'u_jasur',
      type: 'like',
      reelId: 'r_1',
      text: 'Reels videongizni yoqtirdi',
      read: false,
      createdAt: now - 110 * min,
    },
    {
      id: 'n_3',
      userId: 'u_azizbek',
      actorId: 'u_sardor',
      type: 'follow',
      text: 'sizga obuna bo‘ldi',
      read: true,
      createdAt: now - 6 * hr,
    },
  ];

  const messages: MessageRecord[] = [
    {
      id: 'msg_1',
      senderId: 'u_madina',
      recipientId: 'u_azizbek',
      text: 'Salom Azizbek! Samarqand suratlari juda chiroyli chiqibdi.',
      likedBy: ['u_azizbek'],
      read: true,
      createdAt: now - 3 * hr,
    },
    {
      id: 'msg_2',
      senderId: 'u_azizbek',
      recipientId: 'u_madina',
      text: 'Rahmat Madina! Keyingi hafta ko‘rgazma uchun yangi Reels ham tayyorladim.',
      sharedReelId: 'r_1',
      likedBy: [],
      read: true,
      createdAt: now - 2.5 * hr,
    },
    {
      id: 'msg_3',
      senderId: 'u_madina',
      recipientId: 'u_azizbek',
      text: 'Ajoyib! Studiyada uchrashib muhokama qilamiz.',
      likedBy: [],
      read: false,
      createdAt: now - 45 * min,
    },
    {
      id: 'msg_4',
      senderId: 'u_jasur',
      recipientId: 'u_azizbek',
      text: 'Ertaga tongda Chimyonga chiqamizmi?',
      likedBy: [],
      read: false,
      createdAt: now - 20 * min,
    },
  ];

  return { users, posts, reels, comments, stories, notifications, messages };
}

let dbCache: DatabaseSchema | null = null;

export function loadDb(): DatabaseSchema {
  ensureDataDirs();
  if (dbCache) return dbCache;
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (!Array.isArray(parsed.reels)) parsed.reels = [];
      for (const u of parsed.users) {
        if (!Array.isArray(u.savedReels)) u.savedReels = [];
      }
      dbCache = parsed;
      return dbCache;
    } catch {
      // Fallback to seed if corrupted
    }
  }
  dbCache = createInitialSeed();
  saveDb(dbCache);
  return dbCache;
}

export function saveDb(db: DatabaseSchema): void {
  ensureDataDirs();
  dbCache = db;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function toPublicUser(user: UserRecord, db: DatabaseSchema, viewerId?: string | null): PublicUser {
  const postsCount = db.posts.filter((p) => p.userId === user.id).length;
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    bio: user.bio,
    website: user.website,
    avatarUrl: user.avatarUrl,
    isVerified: user.isVerified,
    isPrivate: user.isPrivate,
    followersCount: (user.baseFollowersCount || 0) + user.followers.length,
    followingCount: (user.baseFollowingCount || 0) + user.following.length,
    postsCount,
    isFollowing: viewerId ? user.followers.includes(viewerId) : false,
    followsYou: viewerId ? user.following.includes(viewerId) : false,
  };
}

export function toAuthUser(user: UserRecord, db: DatabaseSchema): AuthUser {
  const pub = toPublicUser(user, db, user.id);
  const unreadNotificationsCount = db.notifications.filter(
    (n) => n.userId === user.id && !n.read
  ).length;
  const unreadMessagesCount = db.messages.filter(
    (m) => m.recipientId === user.id && !m.read
  ).length;
  return {
    ...pub,
    email: user.email,
    followingIds: user.following,
    followerIds: user.followers,
    savedPostIds: user.savedPosts,
    savedReelIds: user.savedReels || [],
    unreadNotificationsCount,
    unreadMessagesCount,
  };
}

export function toCommentDTO(
  comment: CommentRecord,
  db: DatabaseSchema,
  viewerId?: string | null
): CommentDTO | null {
  const author = db.users.find((u) => u.id === comment.userId);
  if (!author) return null;
  return {
    id: comment.id,
    postId: comment.postId,
    reelId: comment.reelId,
    userId: comment.userId,
    parentId: comment.parentId,
    text: comment.text,
    likesCount: comment.likes.length,
    isLiked: viewerId ? comment.likes.includes(viewerId) : false,
    createdAt: comment.createdAt,
    author: toPublicUser(author, db, viewerId),
  };
}

export function toPostDTO(
  post: PostRecord,
  db: DatabaseSchema,
  viewer: UserRecord | null
): PostDTO | null {
  const author = db.users.find((u) => u.id === post.userId);
  if (!author) return null;
  const viewerId = viewer?.id || null;
  const postComments = db.comments
    .filter((c) => c.postId === post.id)
    .sort((a, b) => a.createdAt - b.createdAt);

  const topLevel = postComments.filter((c) => !c.parentId);
  const previewComments = topLevel
    .slice(-2)
    .map((c) => toCommentDTO(c, db, viewerId))
    .filter((c): c is CommentDTO => c !== null);

  return {
    id: post.id,
    userId: post.userId,
    media: post.media,
    caption: post.caption,
    location: post.location,
    category: post.category,
    likesCount: (post.baseLikesCount || 0) + post.likes.length,
    commentsCount: postComments.length,
    isLiked: viewerId ? post.likes.includes(viewerId) : false,
    isSaved: viewer ? viewer.savedPosts.includes(post.id) : false,
    createdAt: post.createdAt,
    author: toPublicUser(author, db, viewerId),
    previewComments,
  };
}

export function toReelDTO(
  reel: ReelRecord,
  db: DatabaseSchema,
  viewer: UserRecord | null
): ReelDTO | null {
  const author = db.users.find((u) => u.id === reel.userId);
  if (!author) return null;
  const viewerId = viewer?.id || null;
  const commentsCount = db.comments.filter((c) => c.reelId === reel.id).length;
  return {
    id: reel.id,
    userId: reel.userId,
    videoUrl: reel.videoUrl,
    thumbnailUrl: reel.thumbnailUrl,
    caption: reel.caption,
    audioName: reel.audioName,
    category: reel.category,
    viewsCount: reel.viewsCount,
    likesCount: (reel.baseLikesCount || 0) + reel.likes.length,
    commentsCount,
    isLiked: viewerId ? reel.likes.includes(viewerId) : false,
    isSaved: viewer ? (viewer.savedReels || []).includes(reel.id) : false,
    createdAt: reel.createdAt,
    author: toPublicUser(author, db, viewerId),
  };
}

export function buildStoryGroups(db: DatabaseSchema, viewer: UserRecord | null): StoryGroupDTO[] {
  const now = Date.now();
  const activeStories = db.stories.filter((s) => s.expiresAt > now);
  const grouped = new Map<string, StoryRecord[]>();

  for (const s of activeStories) {
    if (viewer) {
      const isSelf = s.userId === viewer.id;
      const isFollowing = viewer.following.includes(s.userId);
      const author = db.users.find((u) => u.id === s.userId);
      if (!isSelf && !isFollowing && author?.isPrivate) continue;
    }
    const list = grouped.get(s.userId) || [];
    list.push(s);
    grouped.set(s.userId, list);
  }

  const result: StoryGroupDTO[] = [];
  for (const [userId, items] of grouped.entries()) {
    const user = db.users.find((u) => u.id === userId);
    if (!user) continue;
    const sorted = items.sort((a, b) => a.createdAt - b.createdAt);
    const storyDTOs = sorted.map((s) => ({
      id: s.id,
      userId: s.userId,
      mediaUrl: s.mediaUrl,
      mediaType: s.mediaType,
      caption: s.caption,
      filter: s.filter,
      isViewed: viewer ? s.viewedBy.includes(viewer.id) : false,
      viewsCount: s.viewedBy.length,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
    }));
    const hasUnseen = storyDTOs.some((s) => !s.isViewed);
    result.push({
      user: toPublicUser(user, db, viewer?.id),
      stories: storyDTOs,
      hasUnseen,
    });
  }

  return result.sort((a, b) => {
    if (viewer) {
      if (a.user.id === viewer.id) return -1;
      if (b.user.id === viewer.id) return 1;
    }
    if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
    const latestA = a.stories[a.stories.length - 1]?.createdAt || 0;
    const latestB = b.stories[b.stories.length - 1]?.createdAt || 0;
    return latestB - latestA;
  });
}

export function buildNotifications(db: DatabaseSchema, userId: string): NotificationDTO[] {
  return db.notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 40)
    .map((n) => {
      const actor = db.users.find((u) => u.id === n.actorId);
      if (!actor) return null;
      const post = n.postId ? db.posts.find((p) => p.id === n.postId) : undefined;
      const reel = n.reelId ? db.reels.find((r) => r.id === n.reelId) : undefined;
      return {
        id: n.id,
        type: n.type,
        text: n.text,
        postId: n.postId,
        reelId: n.reelId,
        postThumbnail: post?.media[0]?.url || reel?.thumbnailUrl,
        read: n.read,
        createdAt: n.createdAt,
        actor: toPublicUser(actor, db, userId),
      } as NotificationDTO;
    })
    .filter((n): n is NotificationDTO => n !== null);
}

export function toDirectMessageDTO(
  msg: MessageRecord,
  db: DatabaseSchema,
  viewerId: string
): DirectMessageDTO {
  const shared = msg.sharedPostId ? db.posts.find((p) => p.id === msg.sharedPostId) : undefined;
  const sharedAuthor = shared ? db.users.find((u) => u.id === shared.userId) : undefined;
  const sharedReel = msg.sharedReelId ? db.reels.find((r) => r.id === msg.sharedReelId) : undefined;
  const sharedReelAuthor = sharedReel
    ? db.users.find((u) => u.id === sharedReel.userId)
    : undefined;

  return {
    id: msg.id,
    senderId: msg.senderId,
    recipientId: msg.recipientId,
    text: msg.text,
    imageUrl: msg.imageUrl,
    sharedPostId: msg.sharedPostId,
    sharedPost:
      shared && sharedAuthor
        ? {
            id: shared.id,
            authorUsername: sharedAuthor.username,
            authorAvatar: sharedAuthor.avatarUrl,
            thumbnailUrl: shared.media[0]?.url || '',
            caption: shared.caption,
          }
        : undefined,
    sharedReelId: msg.sharedReelId,
    sharedReel:
      sharedReel && sharedReelAuthor
        ? {
            id: sharedReel.id,
            authorUsername: sharedReelAuthor.username,
            authorAvatar: sharedReelAuthor.avatarUrl,
            thumbnailUrl: sharedReel.thumbnailUrl,
            caption: sharedReel.caption,
            audioName: sharedReel.audioName,
          }
        : undefined,
    isLiked: msg.likedBy.includes(viewerId),
    read: msg.read,
    createdAt: msg.createdAt,
  };
}

export function buildThreads(db: DatabaseSchema, userId: string): ConversationThreadDTO[] {
  const map = new Map<string, MessageRecord[]>();
  for (const m of db.messages) {
    if (m.senderId !== userId && m.recipientId !== userId) continue;
    const otherId = m.senderId === userId ? m.recipientId : m.senderId;
    const list = map.get(otherId) || [];
    list.push(m);
    map.set(otherId, list);
  }

  const threads: ConversationThreadDTO[] = [];
  for (const [otherId, msgs] of map.entries()) {
    const other = db.users.find((u) => u.id === otherId);
    if (!other) continue;
    const sorted = msgs.sort((a, b) => a.createdAt - b.createdAt);
    const last = sorted[sorted.length - 1];
    const unreadCount = sorted.filter((m) => m.recipientId === userId && !m.read).length;
    threads.push({
      participant: toPublicUser(other, db, userId),
      lastMessage: toDirectMessageDTO(last, db, userId),
      unreadCount,
    });
  }

  return threads.sort((a, b) => b.lastMessage.createdAt - a.lastMessage.createdAt);
}

export function generateAvatarSvg(username: string, fullName: string): string {
  const palettes = [
    ['#0EA5E9', '#0369A1'],
    ['#F43F5E', '#BE123C'],
    ['#8B5CF6', '#5B21B6'],
    ['#10B981', '#047857'],
    ['#F59E0B', '#B45309'],
    ['#6366F1', '#3730A3'],
  ];
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = (hash * 31 + username.charCodeAt(i)) >>> 0;
  }
  const [c1, c2] = palettes[hash % palettes.length];
  const parts = fullName.trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase()
      : (username.slice(0, 2) || 'KD').toUpperCase();

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="100%" stop-color="${c2}" />
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="64" fill="url(#g)" />
  <text x="50%" y="53%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="44" font-weight="600" letter-spacing="1">${initials}</text>
</svg>`;
}
