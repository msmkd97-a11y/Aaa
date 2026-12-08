import { useEffect, useRef, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatCount } from '../lib/format';
import { useAppStore } from '../store/useAppStore';
import type { PublicUser } from '../types';
import { Avatar, VerifiedBadge } from './Avatar';
import { PostCard } from './PostCard';
import { StoriesBar } from './StoriesBar';

interface HomeFeedViewProps {
  onHashtagClick: (tag: string) => void;
}

export function HomeFeedView({ onHashtagClick }: HomeFeedViewProps) {
  const user = useAppStore((s) => s.user);
  const posts = useAppStore((s) => s.posts);
  const feedMode = useAppStore((s) => s.feedMode);
  const hasMorePosts = useAppStore((s) => s.hasMorePosts);
  const loadingFeed = useAppStore((s) => s.loadingFeed);
  const setFeedMode = useAppStore((s) => s.setFeedMode);
  const fetchFeed = useAppStore((s) => s.fetchFeed);
  const toggleFollow = useAppStore((s) => s.toggleFollow);
  const openProfile = useAppStore((s) => s.openProfile);
  const setCreateModalMode = useAppStore((s) => s.setCreateModalMode);

  const [suggestions, setSuggestions] = useState<PublicUser[]>([]);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void apiFetch<{ users: PublicUser[] }>('/api/users/suggestions')
      .then((res) => setSuggestions(res.users))
      .catch(() => {});
  }, [user?.followingIds.length]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMorePosts && !loadingFeed) {
          void fetchFeed(false);
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMorePosts, loadingFeed, fetchFeed]);

  if (!user) return null;

  const handleFollowSuggestion = async (u: PublicUser) => {
    const res = await toggleFollow(u.id);
    if (!res) return;
    setSuggestions((prev) =>
      prev.map((item) => (item.id === u.id ? { ...item, isFollowing: res.isFollowing } : item))
    );
  };

  return (
    <div className="max-w-[980px] mx-auto px-3 sm:px-4 py-5 grid lg:grid-cols-[minmax(0,610px)_310px] justify-center gap-8">
      {/* Main Feed Column */}
      <div className="space-y-5 min-w-0">
        <StoriesBar />

        {/* Feed Mode Segmented Tabs */}
        <div className="flex items-center justify-between">
          <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setFeedMode('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                feedMode === 'all'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Tavsiya etilgan
            </button>
            <button
              type="button"
              onClick={() => setFeedMode('following')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                feedMode === 'following'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Obunalar
            </button>
          </div>
        </div>

        {/* Posts List or Skeleton Loaders */}
        {loadingFeed && posts.length === 0 ? (
          <div className="space-y-5 animate-pulse">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden"
              >
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-32 rounded bg-zinc-200 dark:bg-zinc-800" />
                    <div className="h-2.5 w-24 rounded bg-zinc-200 dark:bg-zinc-800" />
                  </div>
                </div>
                <div className="aspect-square bg-zinc-200 dark:bg-zinc-800" />
                <div className="p-4 space-y-2">
                  <div className="h-3.5 w-24 rounded bg-zinc-200 dark:bg-zinc-800" />
                  <div className="h-3.5 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
                </div>
              </div>
            ))}
          </div>
        ) : posts.length === 0 && !loadingFeed ? (
          <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center space-y-3">
            <Sparkles className="w-8 h-8 mx-auto text-sky-500" />
            <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
              Lentangiz hozircha bo‘sh
            </h3>
            <p className="text-xs text-zinc-500 max-w-xs mx-auto">
              Ijodkorlarga obuna bo‘ling yoki birinchi postingizni joylang.
            </p>
            <button
              type="button"
              onClick={() => setCreateModalMode('post')}
              className="px-4 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold cursor-pointer"
            >
              Post yaratish
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} onHashtagClick={onHashtagClick} />
            ))}
          </div>
        )}

        {/* Infinite Scroll Sentinel */}
        <div ref={sentinelRef} className="py-6 flex items-center justify-center">
          {loadingFeed && posts.length > 0 ? (
            <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
          ) : !hasMorePosts && posts.length > 0 ? (
            <span className="text-xs text-zinc-400">
              Barcha so‘nggi postlarni ko‘rib chiqdingiz
            </span>
          ) : null}
        </div>
      </div>

      {/* Desktop Right Rail: Current User + Suggested Accounts */}
      <aside className="hidden lg:block space-y-6 pt-2">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => openProfile(user.username)}
            className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
          >
            <Avatar src={user.avatarUrl} alt={user.fullName} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-sm font-semibold text-zinc-950 dark:text-white truncate">
                <span className="truncate">{user.username}</span>
                {user.isVerified && <VerifiedBadge />}
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate tabular-nums">
                {user.fullName} · {formatCount(user.followersCount)} obunachi
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => openProfile(user.username)}
            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline shrink-0 cursor-pointer"
          >
            Profil
          </button>
        </div>

        {suggestions.length > 0 && (
          <div className="space-y-3.5 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                Siz uchun tavsiyalar
              </span>
            </div>

            <div className="space-y-3">
              {suggestions.map((u) => (
                <div key={u.id} className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => openProfile(u.username)}
                    className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                  >
                    <Avatar src={u.avatarUrl} alt={u.fullName} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-xs font-semibold text-zinc-950 dark:text-white truncate">
                        <span className="truncate">{u.username}</span>
                        {u.isVerified && <VerifiedBadge />}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate tabular-nums">
                        {formatCount(u.followersCount)} obunachi
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleFollowSuggestion(u)}
                    className={`text-xs font-semibold shrink-0 cursor-pointer ${
                      u.isFollowing
                        ? 'text-zinc-500'
                        : 'text-sky-600 dark:text-sky-400 hover:underline'
                    }`}
                  >
                    {u.isFollowing ? 'Obunadasiz' : 'Obuna'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <footer className="pt-4 text-[11px] text-zinc-400 leading-relaxed">
          Kadr · Vizual hikoyalar platformasi
        </footer>
      </aside>
    </div>
  );
}
