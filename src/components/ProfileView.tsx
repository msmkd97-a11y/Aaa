import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Bookmark,
  Camera,
  Clapperboard,
  Grid,
  Heart,
  Layers,
  Link2,
  Lock,
  MessageCircle,
  Play,
  Settings,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatCount, getFilterCss } from '../lib/format';
import { useAppStore } from '../store/useAppStore';
import type { AuthUser, PostDTO, PublicUser, ReelDTO } from '../types';
import { Avatar, VerifiedBadge } from './Avatar';

export function ProfileView() {
  const currentUser = useAppStore((s) => s.user);
  const viewedUsername = useAppStore((s) => s.viewedUsername);
  const updateCurrentUser = useAppStore((s) => s.updateCurrentUser);
  const toggleFollow = useAppStore((s) => s.toggleFollow);
  const setActivePostModalId = useAppStore((s) => s.setActivePostModalId);
  const openReel = useAppStore((s) => s.openReel);
  const openChatWith = useAppStore((s) => s.openChatWith);
  const openProfile = useAppStore((s) => s.openProfile);
  const showToast = useAppStore((s) => s.showToast);

  const targetUsername = viewedUsername || currentUser?.username || '';

  const [profile, setProfile] = useState<PublicUser | null>(null);
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [reels, setReels] = useState<ReelDTO[]>([]);
  const [savedPosts, setSavedPosts] = useState<PostDTO[]>([]);
  const [savedReels, setSavedReels] = useState<ReelDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'posts' | 'reels' | 'saved'>('posts');

  // Edit profile modal
  const [editOpen, setEditOpen] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editWebsite, setEditWebsite] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [editPrivate, setEditPrivate] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Followers / Following list modal
  const [followModal, setFollowModal] = useState<'followers' | 'following' | null>(null);
  const [followList, setFollowList] = useState<PublicUser[]>([]);

  useEffect(() => {
    if (!targetUsername) return;
    setLoading(true);
    setTab('posts');
    void apiFetch<{
      profile: PublicUser;
      posts: PostDTO[];
      reels: ReelDTO[];
      savedPosts: PostDTO[];
      savedReels: ReelDTO[];
    }>(`/api/users/${encodeURIComponent(targetUsername)}`)
      .then((res) => {
        setProfile(res.profile);
        setPosts(res.posts);
        setReels(res.reels || []);
        setSavedPosts(res.savedPosts);
        setSavedReels(res.savedReels || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [
    targetUsername,
    currentUser?.postsCount,
    currentUser?.savedPostIds.length,
    currentUser?.savedReelIds.length,
  ]);

  if (!currentUser) return null;

  const isOwn = profile?.id === currentUser.id;

  const openEditModal = () => {
    if (!profile) return;
    setEditFullName(profile.fullName);
    setEditUsername(profile.username);
    setEditBio(profile.bio);
    setEditWebsite(profile.website);
    setEditAvatar(profile.avatarUrl);
    setEditPrivate(profile.isPrivate);
    setEditOpen(true);
  };

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      try {
        const res = await apiFetch<{ url: string }>('/api/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl: reader.result }),
        });
        setEditAvatar(res.url);
      } catch {
        showToast('Avatar yuklashda xatolik');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: AuthUser }>('/api/users/me', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: editFullName,
          username: editUsername,
          bio: editBio,
          website: editWebsite,
          avatarUrl: editAvatar,
          isPrivate: editPrivate,
        }),
      });
      updateCurrentUser(res.user);
      setProfile(res.user);
      openProfile(res.user.username);
      setEditOpen(false);
      showToast('Profil yangilandi');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Saqlashda xatolik');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleFollowClick = async () => {
    if (!profile) return;
    const res = await toggleFollow(profile.id);
    if (res) {
      setProfile((prev) =>
        prev ? { ...prev, isFollowing: res.isFollowing, followersCount: res.followersCount } : null
      );
    }
  };

  const openFollowList = async (kind: 'followers' | 'following') => {
    if (!profile) return;
    setFollowModal(kind);
    try {
      const res = await apiFetch<{ users: PublicUser[] }>(`/api/users/${profile.id}/${kind}`);
      setFollowList(res.users);
    } catch {
      setFollowList([]);
    }
  };

  return (
    <div className="max-w-[935px] mx-auto px-4 py-8">
      {loading && !profile ? (
        <div className="space-y-8 animate-pulse">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 md:gap-12 pb-8 border-b border-zinc-200 dark:border-zinc-800">
            <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-zinc-200 dark:bg-zinc-800" />
            <div className="flex-1 space-y-3 w-full">
              <div className="h-6 w-44 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
              <div className="flex gap-6">
                <div className="h-4 w-20 rounded bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-4 w-24 rounded bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-4 w-20 rounded bg-zinc-200 dark:bg-zinc-800" />
              </div>
              <div className="h-4 w-72 rounded bg-zinc-200 dark:bg-zinc-800" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5 md:gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-square rounded-xl bg-zinc-200 dark:bg-zinc-800" />
            ))}
          </div>
        </div>
      ) : !profile ? (
        <div className="py-20 text-center text-sm text-zinc-500">Foydalanuvchi topilmadi.</div>
      ) : (
        <>
          {/* Profile Header */}
          <section className="flex flex-col sm:flex-row items-start sm:items-center gap-6 md:gap-12 pb-8 border-b border-zinc-200 dark:border-zinc-800">
            <Avatar src={profile.avatarUrl} alt={profile.fullName} size="xl" />

            <div className="flex-1 min-w-0 space-y-4 w-full">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-xl font-semibold text-zinc-950 dark:text-white">
                    {profile.username}
                  </h2>
                  {profile.isVerified && <VerifiedBadge className="w-4 h-4" />}
                  {profile.isPrivate && <Lock className="w-4 h-4 text-zinc-400" />}
                </div>

                {isOwn ? (
                  <button
                    type="button"
                    onClick={openEditModal}
                    className="px-4 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-900 dark:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Profilni tahrirlash</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleFollowClick()}
                      className={`px-5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        profile.isFollowing
                          ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white'
                          : 'bg-sky-500 hover:bg-sky-600 text-white'
                      }`}
                    >
                      {profile.isFollowing ? 'Obunadasiz' : 'Obuna bo‘lish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openChatWith(profile.id)}
                      className="px-4 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-900 dark:text-white cursor-pointer whitespace-nowrap"
                    >
                      Xabar yozish
                    </button>
                  </div>
                )}
              </div>

              {/* Stats (1,2M formatter) */}
              <div className="flex items-center gap-6 text-sm">
                <div className="tabular-nums">
                  <strong className="font-semibold text-zinc-950 dark:text-white">
                    {formatCount(profile.postsCount)}
                  </strong>{' '}
                  <span className="text-zinc-600 dark:text-zinc-400">post</span>
                </div>
                <button
                  type="button"
                  onClick={() => void openFollowList('followers')}
                  className="tabular-nums hover:opacity-75 cursor-pointer"
                >
                  <strong className="font-semibold text-zinc-950 dark:text-white">
                    {formatCount(profile.followersCount)}
                  </strong>{' '}
                  <span className="text-zinc-600 dark:text-zinc-400">obunachi</span>
                </button>
                <button
                  type="button"
                  onClick={() => void openFollowList('following')}
                  className="tabular-nums hover:opacity-75 cursor-pointer"
                >
                  <strong className="font-semibold text-zinc-950 dark:text-white">
                    {formatCount(profile.followingCount)}
                  </strong>{' '}
                  <span className="text-zinc-600 dark:text-zinc-400">obuna</span>
                </button>
              </div>

              {/* Bio & Website */}
              <div className="space-y-1 text-sm">
                <div className="font-semibold text-zinc-950 dark:text-white">
                  {profile.fullName}
                </div>
                {profile.bio && (
                  <p className="text-zinc-700 dark:text-zinc-300 whitespace-pre-line leading-relaxed max-w-lg">
                    {profile.bio}
                  </p>
                )}
                {profile.website && (
                  <a
                    href={profile.website.startsWith('http') ? profile.website : `https://${profile.website}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline pt-0.5"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{profile.website.replace(/^https?:\/\//, '')}</span>
                  </a>
                )}
              </div>
            </div>
          </section>

          {/* 3 Main Tabs: Postlar, Reels, Saqlangan */}
          <div className="flex items-center justify-center gap-8 border-b border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setTab('posts')}
              className={`py-3.5 text-xs font-semibold flex items-center gap-2 border-t-2 -mt-px cursor-pointer transition-colors ${
                tab === 'posts'
                  ? 'border-zinc-950 dark:border-white text-zinc-950 dark:text-white'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <Grid className="w-4 h-4" />
              <span>Postlar</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('reels')}
              className={`py-3.5 text-xs font-semibold flex items-center gap-2 border-t-2 -mt-px cursor-pointer transition-colors ${
                tab === 'reels'
                  ? 'border-zinc-950 dark:border-white text-zinc-950 dark:text-white'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <Clapperboard className="w-4 h-4" />
              <span>Reels</span>
            </button>
            {isOwn && (
              <button
                type="button"
                onClick={() => setTab('saved')}
                className={`py-3.5 text-xs font-semibold flex items-center gap-2 border-t-2 -mt-px cursor-pointer transition-colors ${
                  tab === 'saved'
                    ? 'border-zinc-950 dark:border-white text-zinc-950 dark:text-white'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <Bookmark className="w-4 h-4" />
                <span>Saqlangan</span>
              </button>
            )}
          </div>

          {/* Grid Body */}
          {profile.isPrivate && !isOwn && !profile.isFollowing ? (
            <div className="py-16 text-center space-y-2">
              <Lock className="w-8 h-8 mx-auto text-zinc-400" />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Bu akkaunt yopiq
              </h3>
              <p className="text-xs text-zinc-500">
                Postlarni ko‘rish uchun obuna bo‘ling.
              </p>
            </div>
          ) : tab === 'reels' ? (
            reels.length === 0 ? (
              <div className="py-16 text-center text-sm text-zinc-400">
                Hali Reels videolar joylanmagan.
              </div>
            ) : (
              <div className="pt-4 grid grid-cols-3 gap-1.5 md:gap-4">
                {reels.map((reel) => (
                  <button
                    key={reel.id}
                    type="button"
                    onClick={() => openReel(reel.id)}
                    className="group relative aspect-[9/16] rounded-lg md:rounded-xl overflow-hidden bg-zinc-900 cursor-pointer"
                  >
                    <img
                      src={reel.thumbnailUrl}
                      alt={reel.caption || 'Reel'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 to-transparent pointer-events-none" />
                    <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 text-white text-xs font-semibold tabular-nums">
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>{formatCount(reel.viewsCount)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )
          ) : tab === 'saved' ? (
            savedPosts.length === 0 && savedReels.length === 0 ? (
              <div className="py-16 text-center text-sm text-zinc-400">
                Hali saqlangan postlar yoki Reels yo‘q.
              </div>
            ) : (
              <div className="pt-4 grid grid-cols-3 gap-1.5 md:gap-4">
                {savedPosts.map((post) => {
                  const first = post.media[0];
                  if (!first) return null;
                  return (
                    <button
                      key={`sp_${post.id}`}
                      type="button"
                      onClick={() => setActivePostModalId(post.id)}
                      className="group relative aspect-square rounded-lg md:rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 cursor-pointer"
                    >
                      <img
                        src={first.url}
                        alt={post.caption || 'Post'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        style={{ filter: getFilterCss(first.filter) }}
                      />
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white text-xs md:text-sm font-semibold tabular-nums">
                        <span className="flex items-center gap-1">
                          <Heart className="w-4 h-4 fill-white" />
                          {formatCount(post.likesCount)}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageCircle className="w-4 h-4 fill-white" />
                          {formatCount(post.commentsCount)}
                        </span>
                      </div>
                    </button>
                  );
                })}
                {savedReels.map((reel) => (
                  <button
                    key={`sr_${reel.id}`}
                    type="button"
                    onClick={() => openReel(reel.id)}
                    className="group relative aspect-square rounded-lg md:rounded-xl overflow-hidden bg-zinc-900 cursor-pointer"
                  >
                    <img
                      src={reel.thumbnailUrl}
                      alt={reel.caption || 'Reel'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <Clapperboard className="w-4 h-4 text-white absolute top-2.5 right-2.5 drop-shadow" />
                    <div className="absolute bottom-2 left-2.5 flex items-center gap-1 text-white text-xs font-semibold drop-shadow tabular-nums">
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>{formatCount(reel.viewsCount)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )
          ) : posts.length === 0 ? (
            <div className="py-16 text-center text-sm text-zinc-400">
              Hali postlar joylanmagan.
            </div>
          ) : (
            <div className="pt-4 grid grid-cols-3 gap-1.5 md:gap-4">
              {posts.map((post) => {
                const first = post.media[0];
                if (!first) return null;
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setActivePostModalId(post.id)}
                    className="group relative aspect-square rounded-lg md:rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 cursor-pointer"
                  >
                    {first.type === 'video' ? (
                      <video
                        src={first.url}
                        muted
                        className="w-full h-full object-cover"
                        style={{ filter: getFilterCss(first.filter) }}
                      />
                    ) : (
                      <img
                        src={first.url}
                        alt={post.caption || 'Post'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        style={{ filter: getFilterCss(first.filter) }}
                      />
                    )}
                    {post.media.length > 1 && (
                      <Layers className="w-4 h-4 text-white absolute top-2.5 right-2.5 drop-shadow" />
                    )}
                    <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white text-xs md:text-sm font-semibold tabular-nums">
                      <span className="flex items-center gap-1">
                        <Heart className="w-4 h-4 fill-white" />
                        {formatCount(post.likesCount)}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageCircle className="w-4 h-4 fill-white" />
                        {formatCount(post.commentsCount)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Edit Profile Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                Profilni tahrirlash
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-4 space-y-3.5">
              <div className="flex items-center gap-4">
                <Avatar src={editAvatar} alt={editFullName} size="lg" />
                <div>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Rasmni o‘zgartirish</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  To‘liq ism
                </label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Bio
                </label>
                <textarea
                  rows={3}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Veb-sayt
                </label>
                <input
                  type="text"
                  value={editWebsite}
                  onChange={(e) => setEditWebsite(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white"
                />
              </div>

              <label className="flex items-center justify-between pt-1 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white">
                    Yopiq akkaunt
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Postlaringizni faqat obunachilaringiz ko‘radi
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={editPrivate}
                  onChange={(e) => setEditPrivate(e.target.checked)}
                  className="w-4 h-4 accent-sky-500"
                />
              </label>

              <button
                type="submit"
                disabled={savingProfile}
                className="w-full h-10 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold cursor-pointer"
              >
                {savingProfile ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Followers / Following Modal */}
      {followModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setFollowModal(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                {followModal === 'followers' ? 'Obunachilar' : 'Obunalar'}
              </h3>
              <button
                type="button"
                onClick={() => setFollowModal(null)}
                className="p-1 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/70 p-2">
              {followList.length === 0 ? (
                <div className="py-8 text-center text-xs text-zinc-400">Ro‘yxat bo‘sh</div>
              ) : (
                followList.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setFollowModal(null);
                      openProfile(u.username);
                    }}
                    className="w-full p-2.5 flex items-center gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 rounded-xl text-left cursor-pointer"
                  >
                    <Avatar src={u.avatarUrl} alt={u.fullName} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                        {u.username}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">{u.fullName}</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
