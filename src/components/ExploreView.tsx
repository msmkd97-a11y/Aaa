import { useEffect, useState } from 'react';
import { Clapperboard, Film, Heart, Layers, MessageCircle, Play, Search, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { EXPLORE_CATEGORIES, formatCount, getFilterCss } from '../lib/format';
import { useAppStore } from '../store/useAppStore';
import type { PostDTO, PublicUser, ReelDTO } from '../types';
import { Avatar, VerifiedBadge } from './Avatar';

interface ExploreViewProps {
  initialTag?: string;
}

type ExploreTile =
  | { kind: 'post'; id: string; item: PostDTO }
  | { kind: 'reel'; id: string; item: ReelDTO };

export function ExploreView({ initialTag = '' }: ExploreViewProps) {
  const openProfile = useAppStore((s) => s.openProfile);
  const openReel = useAppStore((s) => s.openReel);
  const setActivePostModalId = useAppStore((s) => s.setActivePostModalId);
  const toggleFollow = useAppStore((s) => s.toggleFollow);

  const [query, setQuery] = useState(initialTag);
  const [category, setCategory] = useState<string>('Barchasi');
  const [userResults, setUserResults] = useState<PublicUser[]>([]);
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [reels, setReels] = useState<ReelDTO[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [searchingUsers, setSearchingUsers] = useState(false);

  useEffect(() => {
    if (initialTag) setQuery(initialTag);
  }, [initialTag]);

  // Real-time user search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setUserResults([]);
      return;
    }
    setSearchingUsers(true);
    const t = setTimeout(() => {
      void apiFetch<{ users: PublicUser[] }>(`/api/users/search?q=${encodeURIComponent(trimmed)}`)
        .then((res) => setUserResults(res.users))
        .catch(() => {})
        .finally(() => setSearchingUsers(false));
    }, 180);
    return () => clearTimeout(t);
  }, [query]);

  // Explore mixed posts + reels
  useEffect(() => {
    setLoadingPosts(true);
    const t = setTimeout(() => {
      void apiFetch<{ posts: PostDTO[]; reels: ReelDTO[] }>(
        `/api/posts/explore?category=${encodeURIComponent(category)}&q=${encodeURIComponent(query)}`
      )
        .then((res) => {
          setPosts(res.posts);
          setReels(res.reels || []);
        })
        .catch(() => {})
        .finally(() => setLoadingPosts(false));
    }, 180);
    return () => clearTimeout(t);
  }, [category, query]);

  const handleFollowToggle = async (targetUser: PublicUser) => {
    const res = await toggleFollow(targetUser.id);
    if (!res) return;
    setUserResults((prev) =>
      prev.map((u) =>
        u.id === targetUser.id
          ? { ...u, isFollowing: res.isFollowing, followersCount: res.followersCount }
          : u
      )
    );
  };

  // Interleave Posts and Reels into mixed Masonry/Grid
  const mixedTiles: ExploreTile[] = [];
  let pIdx = 0;
  let rIdx = 0;
  while (pIdx < posts.length || rIdx < reels.length) {
    if (pIdx < posts.length) {
      mixedTiles.push({ kind: 'post', id: posts[pIdx].id, item: posts[pIdx] });
      pIdx++;
    }
    if (rIdx < reels.length && mixedTiles.length % 3 === 1) {
      mixedTiles.push({ kind: 'reel', id: reels[rIdx].id, item: reels[rIdx] });
      rIdx++;
    } else if (pIdx < posts.length) {
      mixedTiles.push({ kind: 'post', id: posts[pIdx].id, item: posts[pIdx] });
      pIdx++;
    } else if (rIdx < reels.length) {
      mixedTiles.push({ kind: 'reel', id: reels[rIdx].id, item: reels[rIdx] });
      rIdx++;
    }
  }

  return (
    <div className="max-w-[975px] mx-auto px-4 py-6 space-y-6">
      {/* Real-time Search Bar */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Foydalanuvchi, ism, joylashuv yoki #heshteg qidiring..."
            className="w-full h-12 pl-12 pr-10 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 cursor-pointer"
              aria-label="Tozalash"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* User Search Results Panel */}
        {query.trim() && (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3">
            <div className="px-2 pb-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Foydalanuvchilar
            </div>
            {searchingUsers ? (
              <div className="px-2 py-4 text-xs text-zinc-400">Qidirilmoqda...</div>
            ) : userResults.length === 0 ? (
              <div className="px-2 py-4 text-xs text-zinc-400">
                “{query}” bo‘yicha foydalanuvchi topilmadi.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {userResults.map((u) => (
                  <div key={u.id} className="py-2.5 px-2 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => openProfile(u.username)}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                    >
                      <Avatar src={u.avatarUrl} alt={u.fullName} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-sm font-semibold text-zinc-950 dark:text-white truncate">
                          <span className="truncate">{u.username}</span>
                          {u.isVerified && <VerifiedBadge />}
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          {u.fullName} · {formatCount(u.followersCount)} obunachi
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleFollowToggle(u)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap ${
                        u.isFollowing
                          ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                          : 'bg-sky-500 hover:bg-sky-600 text-white'
                      }`}
                    >
                      {u.isFollowing ? 'Obunadasiz' : 'Obuna bo‘lish'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {EXPLORE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              category === cat
                ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Mixed Masonry / Mosaic Gallery (Posts + Reels) */}
      {loadingPosts ? (
        <div className="grid grid-cols-3 auto-rows-[130px] sm:auto-rows-[200px] md:auto-rows-[250px] gap-1.5 md:gap-3">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className={`rounded-lg md:rounded-xl bg-zinc-200 dark:bg-zinc-800 animate-pulse ${
                idx % 5 === 1 ? 'row-span-2' : ''
              }`}
            />
          ))}
        </div>
      ) : mixedTiles.length === 0 ? (
        <div className="py-20 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Ushbu so‘rov bo‘yicha postlar yoki Reels topilmadi.
        </div>
      ) : (
        <div className="grid grid-cols-3 auto-rows-[130px] sm:auto-rows-[200px] md:auto-rows-[250px] gap-1.5 md:gap-3">
          {mixedTiles.map((tile, idx) => {
            if (tile.kind === 'reel') {
              const reel = tile.item;
              const isTall = idx % 5 === 1 || idx % 5 === 2;
              return (
                <button
                  key={`reel_${reel.id}`}
                  type="button"
                  onClick={() => openReel(reel.id)}
                  className={`group relative overflow-hidden rounded-lg md:rounded-xl bg-zinc-900 cursor-pointer ${
                    isTall ? 'row-span-2' : ''
                  }`}
                >
                  <img
                    src={reel.thumbnailUrl}
                    alt={reel.caption || 'Reel'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute top-2.5 right-2.5 text-white drop-shadow">
                    <Clapperboard className="w-4 h-4" />
                  </div>
                  <div className="absolute bottom-2 left-2.5 flex items-center gap-1 text-white text-xs font-semibold drop-shadow tabular-nums">
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>{formatCount(reel.viewsCount)}</span>
                  </div>
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-5 text-white text-sm font-semibold tabular-nums">
                    <span className="flex items-center gap-1.5">
                      <Heart className="w-4 h-4 fill-white" />
                      {formatCount(reel.likesCount)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MessageCircle className="w-4 h-4 fill-white" />
                      {formatCount(reel.commentsCount)}
                    </span>
                  </div>
                </button>
              );
            }

            const post = tile.item;
            const first = post.media[0];
            if (!first) return null;
            const isTallFeatured = idx % 5 === 1;
            return (
              <button
                key={`post_${post.id}`}
                type="button"
                onClick={() => setActivePostModalId(post.id)}
                className={`group relative overflow-hidden rounded-lg md:rounded-xl bg-zinc-100 dark:bg-zinc-900 cursor-pointer ${
                  isTallFeatured ? 'row-span-2' : ''
                }`}
              >
                {first.type === 'video' ? (
                  <video
                    src={first.url}
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                    style={{ filter: getFilterCss(first.filter) }}
                  />
                ) : (
                  <img
                    src={first.url}
                    alt={post.caption || 'Explore post'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    style={{ filter: getFilterCss(first.filter) }}
                  />
                )}

                <div className="absolute top-2.5 right-2.5 text-white drop-shadow">
                  {post.media.length > 1 ? (
                    <Layers className="w-4 h-4" />
                  ) : first.type === 'video' ? (
                    <Film className="w-4 h-4" />
                  ) : null}
                </div>

                <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-5 text-white text-sm font-semibold tabular-nums">
                  <span className="flex items-center gap-1.5">
                    <Heart className="w-4 h-4 fill-white" />
                    {formatCount(post.likesCount)}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <MessageCircle className="w-4 h-4 fill-white" />
                    {formatCount(post.commentsCount)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
