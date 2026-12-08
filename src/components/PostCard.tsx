import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatCount, formatRelativeTime, getFilterCss } from '../lib/format';
import { useAppStore } from '../store/useAppStore';
import type { PostDTO } from '../types';
import { Avatar, VerifiedBadge } from './Avatar';

interface PostCardProps {
  post: PostDTO;
  onHashtagClick?: (tag: string) => void;
}

export function renderRichCaption(
  text: string,
  onUserClick: (username: string) => void,
  onTagClick?: (tag: string) => void
): ReactNode[] {
  const parts = text.split(/([@#][a-zA-Z0-9_.\u0400-\u04FF]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('@') && part.length > 1) {
      const uname = part.slice(1);
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onUserClick(uname)}
          className="font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
        >
          {part}
        </button>
      );
    }
    if (part.startsWith('#') && part.length > 1) {
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onTagClick?.(part.slice(1))}
          className="text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
        >
          {part}
        </button>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function PostCard({ post, onHashtagClick }: PostCardProps) {
  const currentUser = useAppStore((s) => s.user);
  const toggleLikePost = useAppStore((s) => s.toggleLikePost);
  const toggleSavePost = useAppStore((s) => s.toggleSavePost);
  const addCommentToPost = useAppStore((s) => s.addCommentToPost);
  const toggleFollow = useAppStore((s) => s.toggleFollow);
  const setActivePostModalId = useAppStore((s) => s.setActivePostModalId);
  const setSharePost = useAppStore((s) => s.setSharePost);
  const openProfile = useAppStore((s) => s.openProfile);
  const deletePost = useAppStore((s) => s.deletePost);
  const updatePostDetails = useAppStore((s) => s.updatePostDetails);
  const showToast = useAppStore((s) => s.showToast);

  const [slideIdx, setSlideIdx] = useState(0);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [muted, setMuted] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editCaption, setEditCaption] = useState(post.caption);
  const [editLocation, setEditLocation] = useState(post.location);

  const lastTapRef = useRef<number>(0);
  const commentInputRef = useRef<HTMLInputElement>(null);

  const isOwn = currentUser?.id === post.author.id;
  const media = post.media[slideIdx] || post.media[0];

  const triggerDoubleTapLike = () => {
    setShowHeartBurst(false);
    requestAnimationFrame(() => setShowHeartBurst(true));
    setTimeout(() => setShowHeartBurst(false), 900);
    void toggleLikePost(post.id, true);
  };

  const handleMediaClick = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      triggerDoubleTapLike();
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  const handleQuickComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    const added = await addCommentToPost(post.id, commentText.trim());
    if (added) setCommentText('');
    setSubmittingComment(false);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    await updatePostDetails(post.id, editCaption, editLocation);
    setEditing(false);
    setMenuOpen(false);
  };

  const copyPostLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?post=${post.id}`);
      showToast('Havola nusxalandi');
    } catch {
      showToast('Havola tayyor');
    }
    setMenuOpen(false);
  };

  return (
    <article className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => openProfile(post.author.username)}
            className="cursor-pointer shrink-0"
          >
            <Avatar src={post.author.avatarUrl} alt={post.author.fullName} size="md" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => openProfile(post.author.username)}
                className="text-sm font-semibold text-zinc-950 dark:text-white hover:underline truncate cursor-pointer"
              >
                {post.author.username}
              </button>
              {post.author.isVerified && <VerifiedBadge />}
              <span className="text-zinc-400 text-xs" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {formatRelativeTime(post.createdAt)}
              </span>
              {!isOwn && !post.author.isFollowing && (
                <>
                  <span className="text-zinc-400 text-xs" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => void toggleFollow(post.author.id)}
                    className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Obuna bo‘lish
                  </button>
                </>
              )}
            </div>
            {post.location && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{post.location}</p>
            )}
          </div>
        </div>

        {/* Options Menu */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setMenuOpen((v) => !v);
              setConfirmDelete(false);
            }}
            className="min-w-[40px] min-h-[40px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-400 cursor-pointer"
            aria-label="Post amallari"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1 w-48 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-lg py-1.5 z-20">
              <button
                type="button"
                onClick={copyPostLink}
                className="w-full px-3.5 py-2 text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Havolani nusxalash
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openProfile(post.author.username);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Muallif profiliga o‘tish
              </button>
              {isOwn && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditCaption(post.caption);
                      setEditLocation(post.location);
                      setEditing(true);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 flex items-center gap-2 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Tahrirlash</span>
                  </button>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>O‘chirish</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void deletePost(post.id)}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 cursor-pointer"
                    >
                      Ha, postni o‘chirish
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Media Carousel */}
      <div
        className="relative bg-zinc-100 dark:bg-zinc-950 select-none overflow-hidden cursor-pointer"
        onClick={handleMediaClick}
      >
        <div
          className={`w-full ${
            media.aspectRatio === '3:4' || media.aspectRatio === '4:5'
              ? 'aspect-[4/5]'
              : media.aspectRatio === '4:3'
                ? 'aspect-[4/3]'
                : media.aspectRatio === '16:9'
                  ? 'aspect-video'
                  : 'aspect-square'
          } max-h-[620px] flex items-center justify-center`}
        >
          {media.type === 'video' ? (
            <video
              src={media.url}
              autoPlay
              loop
              muted={muted}
              playsInline
              className="w-full h-full object-cover"
              style={{ filter: getFilterCss(media.filter) }}
            />
          ) : (
            <img
              src={media.url}
              alt={post.caption || `${post.author.username} posti`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              style={{ filter: getFilterCss(media.filter) }}
            />
          )}
        </div>

        {/* Double-tap heart animation */}
        {showHeartBurst && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <Heart className="w-24 h-24 text-white fill-white drop-shadow-xl animate-heart-burst" />
          </div>
        )}

        {/* Video mute toggle */}
        {media.type === 'video' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMuted((m) => !m);
            }}
            className="absolute bottom-3 right-3 z-10 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
            aria-label={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        )}

        {/* Carousel controls */}
        {post.media.length > 1 && (
          <>
            <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-medium tabular-nums pointer-events-none">
              {slideIdx + 1} / {post.media.length}
            </div>
            {slideIdx > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlideIdx((i) => i - 1);
                }}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-zinc-900 shadow flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                aria-label="Oldingi rasm"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            {slideIdx < post.media.length - 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlideIdx((i) => i + 1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-zinc-900 shadow flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                aria-label="Keyingi rasm"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Action Bar */}
      <div className="px-4 pt-3 pb-1 flex items-center justify-between">
        <div className="flex items-center gap-1 -ml-2">
          <button
            type="button"
            onClick={() => void toggleLikePost(post.id)}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-transform active:scale-90 cursor-pointer"
            aria-label={post.isLiked ? 'Laykni olib tashlash' : 'Layk bosish'}
          >
            <Heart
              className={`w-6 h-6 transition-colors ${
                post.isLiked ? 'text-rose-500 fill-rose-500' : 'text-zinc-800 dark:text-zinc-200'
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => setActivePostModalId(post.id)}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-zinc-800 dark:text-zinc-200 cursor-pointer"
            aria-label="Izohlar"
          >
            <MessageCircle className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={() => setSharePost(post)}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-zinc-800 dark:text-zinc-200 cursor-pointer"
            aria-label="Ulashish"
          >
            <Send className="w-6 h-6" />
          </button>
        </div>

        {/* Carousel dots centered */}
        {post.media.length > 1 && (
          <div className="flex items-center gap-1.5">
            {post.media.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSlideIdx(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === slideIdx
                    ? 'w-3 bg-sky-500'
                    : 'w-1.5 bg-zinc-300 dark:bg-zinc-700'
                }`}
                aria-label={`${idx + 1}-slayd`}
              />
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => void toggleSavePost(post.id)}
          className="min-w-[42px] min-h-[42px] -mr-2 flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800/70 cursor-pointer"
          aria-label={post.isSaved ? 'Saqlangandan olib tashlash' : 'Saqlash'}
        >
          <Bookmark
            className={`w-6 h-6 ${
              post.isSaved
                ? 'text-zinc-950 dark:text-white fill-current'
                : 'text-zinc-800 dark:text-zinc-200'
            }`}
          />
        </button>
      </div>

      {/* Likes, Caption, Comments */}
      <div className="px-4 pb-3.5 space-y-2">
        <div className="text-sm font-semibold text-zinc-950 dark:text-white tabular-nums">
          {formatCount(post.likesCount)} ta layk
        </div>

        {editing ? (
          <form onSubmit={handleSaveEdit} className="space-y-2 pt-1">
            <textarea
              rows={2}
              value={editCaption}
              onChange={(e) => setEditCaption(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white"
              placeholder="Tavsif..."
            />
            <input
              type="text"
              value={editLocation}
              onChange={(e) => setEditLocation(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white"
              placeholder="Joylashuv..."
            />
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-sky-500 text-white text-xs font-semibold cursor-pointer"
              >
                Saqlash
              </button>
            </div>
          </form>
        ) : (
          post.caption && (
            <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
              <button
                type="button"
                onClick={() => openProfile(post.author.username)}
                className="font-semibold text-zinc-950 dark:text-white hover:underline mr-1.5 cursor-pointer"
              >
                {post.author.username}
              </button>
              {renderRichCaption(post.caption, openProfile, onHashtagClick)}
            </p>
          )
        )}

        {post.commentsCount > 0 && (
          <button
            type="button"
            onClick={() => setActivePostModalId(post.id)}
            className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer tabular-nums"
          >
            Barcha {post.commentsCount} ta izohni ko‘rish
          </button>
        )}

        {post.previewComments.length > 0 && (
          <div className="space-y-1">
            {post.previewComments.map((c) => (
              <div key={c.id} className="text-sm text-zinc-800 dark:text-zinc-200 leading-snug">
                <button
                  type="button"
                  onClick={() => openProfile(c.author.username)}
                  className="font-semibold text-zinc-950 dark:text-white hover:underline mr-1.5 cursor-pointer"
                >
                  {c.author.username}
                </button>
                <span>{c.text}</span>
              </div>
            ))}
          </div>
        )}

        {/* Quick Comment Input */}
        <form
          onSubmit={handleQuickComment}
          className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center gap-2"
        >
          <input
            ref={commentInputRef}
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Izoh qoldiring..."
            className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none py-1"
          />
          {commentText.trim() && (
            <button
              type="submit"
              disabled={submittingComment}
              className="text-xs font-semibold text-sky-500 hover:text-sky-600 disabled:opacity-50 px-2 py-1 cursor-pointer whitespace-nowrap"
            >
              Yuborish
            </button>
          )}
        </form>
      </div>
    </article>
  );
}
