import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Disc3,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Plus,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatCount, formatRelativeTime } from '../lib/format';
import { useAppStore } from '../store/useAppStore';
import type { CommentDTO, ReelDTO } from '../types';
import { Avatar, VerifiedBadge } from './Avatar';
import { renderRichCaption } from './PostCard';

interface ReelsViewProps {
  onHashtagClick?: (tag: string) => void;
}

export function ReelsView({ onHashtagClick }: ReelsViewProps) {
  const user = useAppStore((s) => s.user);
  const reels = useAppStore((s) => s.reels);
  const loadingReels = useAppStore((s) => s.loadingReels);
  const activeReelId = useAppStore((s) => s.activeReelId);
  const fetchReels = useAppStore((s) => s.fetchReels);
  const toggleLikeReel = useAppStore((s) => s.toggleLikeReel);
  const toggleSaveReel = useAppStore((s) => s.toggleSaveReel);
  const deleteReel = useAppStore((s) => s.deleteReel);
  const toggleFollow = useAppStore((s) => s.toggleFollow);
  const setShareReel = useAppStore((s) => s.setShareReel);
  const setCreateModalMode = useAppStore((s) => s.setCreateModalMode);
  const openProfile = useAppStore((s) => s.openProfile);
  const showToast = useAppStore((s) => s.showToast);

  const [muted, setMuted] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [commentDrawerReel, setCommentDrawerReel] = useState<ReelDTO | null>(null);
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const viewedSetRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (reels.length === 0) void fetchReels();
  }, [reels.length, fetchReels]);

  // Jump to requested reelId if navigated from Explore/Profile
  useEffect(() => {
    if (!activeReelId || reels.length === 0) return;
    const idx = reels.findIndex((r) => r.id === activeReelId);
    if (idx !== -1 && itemRefs.current[idx]) {
      itemRefs.current[idx]?.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
      setActiveIndex(idx);
    }
  }, [activeReelId, reels.length]);

  // Track which reel is currently snapped in view
  useEffect(() => {
    const root = containerRef.current;
    if (!root || reels.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            const idx = Number((entry.target as HTMLElement).dataset.index);
            if (!Number.isNaN(idx)) {
              setActiveIndex(idx);
              const reel = reels[idx];
              if (reel && !viewedSetRef.current.has(reel.id)) {
                viewedSetRef.current.add(reel.id);
                void apiFetch(`/api/reels/${reel.id}/view`, { method: 'POST' }).catch(() => {});
              }
            }
          }
        }
      },
      { root, threshold: [0.65] }
    );

    itemRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [reels]);

  const scrollToIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(reels.length - 1, idx));
    itemRefs.current[clamped]?.scrollIntoView({ behavior: 'smooth' });
  };

  const openComments = async (reel: ReelDTO) => {
    setCommentDrawerReel(reel);
    setLoadingComments(true);
    try {
      const res = await apiFetch<{ comments: CommentDTO[] }>(`/api/reels/${reel.id}/comments`);
      setComments(res.comments);
    } catch {
      setComments([]);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentDrawerReel || !commentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    try {
      const res = await apiFetch<{ comment: CommentDTO; commentsCount: number }>(
        `/api/reels/${commentDrawerReel.id}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ text: commentText.trim() }),
        }
      );
      setComments((prev) => [...prev, res.comment]);
      setCommentText('');
      useAppStore.setState((prev) => ({
        reels: prev.reels.map((r) =>
          r.id === commentDrawerReel.id ? { ...r, commentsCount: res.commentsCount } : r
        ),
      }));
    } catch {
      showToast('Izoh yuborishda xatolik');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleLikeComment = async (commentId: string) => {
    if (!commentDrawerReel) return;
    try {
      const res = await apiFetch<{ isLiked: boolean; likesCount: number }>(
        `/api/reels/${commentDrawerReel.id}/comments/${commentId}/like`,
        { method: 'POST' }
      );
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, isLiked: res.isLiked, likesCount: res.likesCount } : c
        )
      );
    } catch {
      // ignore
    }
  };

  if (loadingReels && reels.length === 0) {
    return (
      <div className="h-[calc(100vh-108px)] md:h-screen flex items-center justify-center bg-zinc-950">
        <div className="w-full max-w-[400px] h-[82vh] rounded-2xl bg-zinc-900 animate-pulse border border-zinc-800" />
      </div>
    );
  }

  return (
    <div className="relative h-[calc(100vh-108px)] md:h-screen bg-zinc-950 overflow-hidden">
      {/* Top-right Create Reel CTA */}
      <button
        type="button"
        onClick={() => setCreateModalMode('reel')}
        className="fixed top-16 md:top-5 right-4 md:right-6 z-20 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-white/15"
      >
        <Plus className="w-4 h-4" />
        <span>Reel yuklash</span>
      </button>

      {/* Desktop Prev/Next Scroll Controls */}
      {reels.length > 1 && (
        <div className="hidden md:flex flex-col gap-2 fixed right-6 top-1/2 -translate-y-1/2 z-20">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => scrollToIndex(activeIndex - 1)}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
            aria-label="Oldingi reel"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={activeIndex >= reels.length - 1}
            onClick={() => scrollToIndex(activeIndex + 1)}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
            aria-label="Keyingi reel"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Vertical Snap-Scroll Feed */}
      <div
        ref={containerRef}
        className="h-full overflow-y-scroll snap-y snap-mandatory no-scrollbar"
      >
        {reels.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-white gap-3 p-6 text-center">
            <p className="text-sm text-zinc-400">Hali Reels videolar yo‘q.</p>
            <button
              type="button"
              onClick={() => setCreateModalMode('reel')}
              className="px-4 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold cursor-pointer"
            >
              Birinchi Reelni yuklash
            </button>
          </div>
        ) : (
          reels.map((reel, idx) => (
            <div
              key={reel.id}
              data-index={idx}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              className="h-full w-full snap-start snap-always flex items-center justify-center md:py-4"
            >
              <ReelSlide
                reel={reel}
                isActive={idx === activeIndex}
                muted={muted}
                isOwn={user?.id === reel.author.id}
                onToggleMute={() => setMuted((m) => !m)}
                onDoubleTapLike={() => void toggleLikeReel(reel.id, true)}
                onToggleLike={() => void toggleLikeReel(reel.id)}
                onToggleSave={() => void toggleSaveReel(reel.id)}
                onOpenComments={() => void openComments(reel)}
                onShare={() => setShareReel(reel)}
                onFollow={() => void toggleFollow(reel.author.id)}
                onOpenProfile={() => openProfile(reel.author.username)}
                onDelete={() => void deleteReel(reel.id)}
                onHashtagClick={onHashtagClick}
              />
            </div>
          ))
        )}
      </div>

      {/* Comments Bottom Drawer / Modal */}
      {commentDrawerReel && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center"
          onClick={() => setCommentDrawerReel(null)}
        >
          <div
            className="w-full max-w-md h-[70vh] md:h-[540px] bg-white dark:bg-zinc-900 border-t md:border border-zinc-200 dark:border-zinc-800 rounded-t-3xl md:rounded-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-2 pb-3 px-4 border-b border-zinc-200 dark:border-zinc-800">
              <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto mb-2.5 md:hidden" />
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Izohlar · {formatCount(comments.length)}
                </h3>
                <button
                  type="button"
                  onClick={() => setCommentDrawerReel(null)}
                  className="p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {loadingComments ? (
                <div className="py-10 text-center text-xs text-zinc-400">Yuklanmoqda...</div>
              ) : comments.length === 0 ? (
                <div className="py-14 text-center text-xs text-zinc-400">
                  Hali izohlar yo‘q. Birinchi bo‘lib fikr qoldiring!
                </div>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCommentDrawerReel(null);
                        openProfile(c.author.username);
                      }}
                      className="cursor-pointer shrink-0"
                    >
                      <Avatar src={c.author.avatarUrl} alt={c.author.fullName} size="sm" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-snug">
                        <button
                          type="button"
                          onClick={() => {
                            setCommentDrawerReel(null);
                            openProfile(c.author.username);
                          }}
                          className="font-semibold text-zinc-950 dark:text-white hover:underline mr-1.5 cursor-pointer"
                        >
                          {c.author.username}
                        </button>
                        {c.text}
                      </p>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-zinc-400">
                        <span>{formatRelativeTime(c.createdAt)}</span>
                        {c.likesCount > 0 && (
                          <span className="tabular-nums">{formatCount(c.likesCount)} layk</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleLikeComment(c.id)}
                      className="p-1 text-zinc-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${
                          c.isLiked ? 'text-rose-500 fill-rose-500' : ''
                        }`}
                      />
                    </button>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleAddComment}
              className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2"
            >
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Izoh yozing..."
                className="flex-1 h-10 px-4 rounded-full bg-zinc-100 dark:bg-zinc-800 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentText.trim() || submittingComment}
                className="px-4 h-10 rounded-full bg-sky-500 hover:bg-sky-600 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                Yuborish
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

interface ReelSlideProps {
  reel: ReelDTO;
  isActive: boolean;
  muted: boolean;
  isOwn: boolean;
  onToggleMute: () => void;
  onDoubleTapLike: () => void;
  onToggleLike: () => void;
  onToggleSave: () => void;
  onOpenComments: () => void;
  onShare: () => void;
  onFollow: () => void;
  onOpenProfile: () => void;
  onDelete: () => void;
  onHashtagClick?: (tag: string) => void;
}

function ReelSlide({
  reel,
  isActive,
  muted,
  isOwn,
  onToggleMute,
  onDoubleTapLike,
  onToggleLike,
  onToggleSave,
  onOpenComments,
  onShare,
  onFollow,
  onOpenProfile,
  onDelete,
  onHashtagClick,
}: ReelSlideProps) {
  const showToast = useAppStore((s) => s.showToast);
  const openProfile = useAppStore((s) => s.openProfile);
  const videoRef = useRef<HTMLVideoElement>(null);
  const tapTimerRef = useRef<number | null>(null);

  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [showMuteBadge, setShowMuteBadge] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Auto-play / Pause when entering or leaving viewport
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isActive) {
      vid.currentTime = 0;
      const playPromise = vid.play();
      if (playPromise) playPromise.catch(() => {});
    } else {
      vid.pause();
    }
  }, [isActive]);

  const handleVideoTap = () => {
    if (tapTimerRef.current !== null) {
      window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
      setShowHeartBurst(false);
      requestAnimationFrame(() => setShowHeartBurst(true));
      setTimeout(() => setShowHeartBurst(false), 900);
      onDoubleTapLike();
    } else {
      tapTimerRef.current = window.setTimeout(() => {
        tapTimerRef.current = null;
        onToggleMute();
        setShowMuteBadge(true);
        setTimeout(() => setShowMuteBadge(false), 850);
      }, 240);
    }
  };

  return (
    <div className="relative w-full h-full md:max-w-[420px] md:h-[calc(100vh-32px)] md:rounded-2xl overflow-hidden bg-black select-none shadow-2xl">
      <video
        ref={videoRef}
        src={reel.videoUrl}
        poster={reel.thumbnailUrl}
        loop
        muted={muted}
        playsInline
        onClick={handleVideoTap}
        className="w-full h-full object-cover cursor-pointer"
      />

      {/* Contrast scrims */}
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/50 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none" />

      {/* Center Mute/Unmute indicator */}
      {showMuteBadge && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-14 h-14 rounded-full bg-black/65 backdrop-blur-md text-white flex items-center justify-center">
            {muted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6" />}
          </div>
        </div>
      )}

      {/* Double-tap heart burst */}
      {showHeartBurst && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <Heart className="w-24 h-24 text-white fill-white drop-shadow-xl animate-heart-burst" />
        </div>
      )}

      {/* Persistent Mute button top-left */}
      <button
        type="button"
        onClick={onToggleMute}
        className="absolute top-4 left-4 z-10 w-9 h-9 rounded-full bg-black/45 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer"
        aria-label={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
      >
        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </button>

      {/* Right Vertical Action Bar */}
      <div className="absolute right-3 bottom-6 z-20 flex flex-col items-center gap-4 text-white">
        <button
          type="button"
          onClick={onToggleLike}
          className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition-transform"
        >
          <div className="w-11 h-11 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center">
            <Heart
              className={`w-6 h-6 ${reel.isLiked ? 'text-rose-500 fill-rose-500' : 'text-white'}`}
            />
          </div>
          <span className="text-xs font-semibold tabular-nums drop-shadow">
            {formatCount(reel.likesCount)}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenComments}
          className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition-transform"
        >
          <div className="w-11 h-11 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center">
            <MessageCircle className="w-6 h-6 text-white" />
          </div>
          <span className="text-xs font-semibold tabular-nums drop-shadow">
            {formatCount(reel.commentsCount)}
          </span>
        </button>

        <button
          type="button"
          onClick={onShare}
          className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition-transform"
        >
          <div className="w-11 h-11 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center">
            <Send className="w-6 h-6 text-white" />
          </div>
          <span className="text-[11px] font-medium drop-shadow">Ulashish</span>
        </button>

        <button
          type="button"
          onClick={onToggleSave}
          className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition-transform"
        >
          <div className="w-11 h-11 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center">
            <Bookmark
              className={`w-6 h-6 ${reel.isSaved ? 'text-white fill-white' : 'text-white'}`}
            />
          </div>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center cursor-pointer"
            aria-label="Menyu"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {menuOpen && (
            <div className="absolute right-12 bottom-0 w-44 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl py-1.5 text-left z-30">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(`${window.location.origin}/?reel=${reel.id}`);
                    showToast('Reel havolasi nusxalandi');
                  } catch {
                    showToast('Havola tayyor');
                  }
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                Havolani nusxalash
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenProfile();
                }}
                className="w-full px-3.5 py-2 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                Muallif profili
              </button>
              {isOwn && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete();
                  }}
                  className="w-full px-3.5 py-2 text-xs text-rose-400 hover:bg-zinc-800 flex items-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reelni o‘chirish</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Spinning Audio Disc */}
        <div
          className={`w-9 h-9 rounded-full border-2 border-white/80 overflow-hidden bg-zinc-900 flex items-center justify-center ${
            isActive ? 'animate-spin' : ''
          }`}
          style={{ animationDuration: '4s' }}
        >
          <Disc3 className="w-5 h-5 text-white/90" />
        </div>
      </div>

      {/* Bottom-Left Author, Follow, Expandable Caption & Audio */}
      <div className="absolute left-4 right-20 bottom-6 z-20 space-y-2.5 text-white">
        <div className="flex items-center gap-2.5 flex-wrap">
          <button type="button" onClick={onOpenProfile} className="cursor-pointer shrink-0">
            <Avatar src={reel.author.avatarUrl} alt={reel.author.fullName} size="sm" />
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            className="text-sm font-semibold hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>{reel.author.username}</span>
            {reel.author.isVerified && <VerifiedBadge />}
          </button>
          {!isOwn && (
            <button
              type="button"
              onClick={onFollow}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                reel.author.isFollowing
                  ? 'border-white/40 bg-white/10 text-white'
                  : 'border-white bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              {reel.author.isFollowing ? 'Obunadasiz' : 'Obuna bo‘lish'}
            </button>
          )}
        </div>

        {reel.caption && (
          <div className="text-xs sm:text-sm leading-snug text-white/95">
            <p className={expanded ? '' : 'line-clamp-2'}>
              {renderRichCaption(reel.caption, openProfile, onHashtagClick)}
            </p>
            {reel.caption.length > 75 && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="text-xs font-medium text-white/70 hover:text-white mt-0.5 cursor-pointer"
              >
                {expanded ? 'Yopish' : '...ko‘proq'}
              </button>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 text-xs text-white/90">
          <Music2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{reel.audioName}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums shrink-0">{formatCount(reel.viewsCount)} ko‘rish</span>
        </div>
      </div>
    </div>
  );
}
