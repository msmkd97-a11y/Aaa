import { useEffect, useState, type FormEvent } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatCount, formatRelativeTime, getFilterCss } from '../lib/format';
import { useAppStore } from '../store/useAppStore';
import type { CommentDTO, PostDTO } from '../types';
import { Avatar, VerifiedBadge } from './Avatar';
import { renderRichCaption } from './PostCard';

export function PostDetailModal() {
  const user = useAppStore((s) => s.user);
  const postId = useAppStore((s) => s.activePostModalId);
  const setActivePostModalId = useAppStore((s) => s.setActivePostModalId);
  const toggleLikePost = useAppStore((s) => s.toggleLikePost);
  const toggleSavePost = useAppStore((s) => s.toggleSavePost);
  const addCommentToPost = useAppStore((s) => s.addCommentToPost);
  const setSharePost = useAppStore((s) => s.setSharePost);
  const openProfile = useAppStore((s) => s.openProfile);
  const deletePost = useAppStore((s) => s.deletePost);

  const [post, setPost] = useState<PostDTO | null>(null);
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; username: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sync like/save from store posts if present
  const storePost = useAppStore((s) => s.posts.find((p) => p.id === postId));

  useEffect(() => {
    if (!postId) {
      setPost(null);
      setComments([]);
      return;
    }
    setSlideIdx(0);
    setReplyTo(null);
    setLoading(true);
    void apiFetch<{ post: PostDTO; comments: CommentDTO[] }>(`/api/posts/${postId}`)
      .then((res) => {
        setPost(res.post);
        setComments(res.comments);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [postId]);

  useEffect(() => {
    if (!postId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePostModalId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [postId, setActivePostModalId]);

  if (!postId) return null;

  const activePost = storePost || post;
  const media = activePost?.media[slideIdx] || activePost?.media[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePost || !commentText.trim() || submitting) return;
    setSubmitting(true);
    const created = await addCommentToPost(
      activePost.id,
      commentText.trim(),
      replyTo?.id || null
    );
    if (created) {
      if (replyTo) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === replyTo.id ? { ...c, replies: [...(c.replies || []), created] } : c
          )
        );
      } else {
        setComments((prev) => [...prev, { ...created, replies: [] }]);
      }
      setCommentText('');
      setReplyTo(null);
    }
    setSubmitting(false);
  };

  const handleLikeComment = async (commentId: string) => {
    if (!activePost) return;
    try {
      const res = await apiFetch<{ isLiked: boolean; likesCount: number }>(
        `/api/posts/${activePost.id}/comments/${commentId}/like`,
        { method: 'POST' }
      );
      const patch = (list: CommentDTO[]): CommentDTO[] =>
        list.map((c) => ({
          ...c,
          isLiked: c.id === commentId ? res.isLiked : c.isLiked,
          likesCount: c.id === commentId ? res.likesCount : c.likesCount,
          replies: c.replies ? patch(c.replies) : [],
        }));
      setComments((prev) => patch(prev));
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 md:p-6"
      onClick={() => setActivePostModalId(null)}
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        onClick={() => setActivePostModalId(null)}
        className="fixed top-4 right-4 z-50 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
        aria-label="Yopish"
      >
        <X className="w-5 h-5" />
      </button>

      <div
        className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden grid md:grid-cols-[1.2fr_1fr]"
        onClick={(e) => e.stopPropagation()}
      >
        {loading && !activePost ? (
          <div className="col-span-2 py-24 text-center text-sm text-zinc-500">
            Yuklanmoqda...
          </div>
        ) : activePost && media ? (
          <>
            {/* Media Pane */}
            <div className="relative bg-black flex items-center justify-center min-h-[300px] md:min-h-[540px] max-h-[50vh] md:max-h-[90vh]">
              {media.type === 'video' ? (
                <video
                  src={media.url}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="w-full h-full object-contain max-h-[90vh]"
                  style={{ filter: getFilterCss(media.filter) }}
                />
              ) : (
                <img
                  src={media.url}
                  alt={activePost.caption || 'Post'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain max-h-[90vh]"
                  style={{ filter: getFilterCss(media.filter) }}
                />
              )}

              {activePost.media.length > 1 && (
                <>
                  {slideIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => setSlideIdx((i) => i - 1)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-zinc-900 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  )}
                  {slideIdx < activePost.media.length - 1 && (
                    <button
                      type="button"
                      onClick={() => setSlideIdx((i) => i + 1)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-zinc-900 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Right Pane: Header, Caption, Comments, Form */}
            <div className="flex flex-col max-h-[45vh] md:max-h-[90vh]">
              <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => openProfile(activePost.author.username)}
                  className="flex items-center gap-2.5 min-w-0 cursor-pointer"
                >
                  <Avatar
                    src={activePost.author.avatarUrl}
                    alt={activePost.author.fullName}
                    size="sm"
                  />
                  <div className="text-left min-w-0">
                    <div className="flex items-center gap-1 text-sm font-semibold text-zinc-950 dark:text-white truncate">
                      <span className="truncate">{activePost.author.username}</span>
                      {activePost.author.isVerified && <VerifiedBadge />}
                    </div>
                    {activePost.location && (
                      <div className="text-xs text-zinc-500 truncate">{activePost.location}</div>
                    )}
                  </div>
                </button>
                {user?.id === activePost.author.id && (
                  <button
                    type="button"
                    onClick={() => void deletePost(activePost.id)}
                    className="p-2 text-zinc-400 hover:text-rose-500 cursor-pointer"
                    title="Postni o‘chirish"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Scrollable Comments */}
              <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
                {activePost.caption && (
                  <div className="flex items-start gap-2.5 pb-3 border-b border-zinc-100 dark:border-zinc-900">
                    <Avatar
                      src={activePost.author.avatarUrl}
                      alt={activePost.author.fullName}
                      size="sm"
                    />
                    <div className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                      <span className="font-semibold text-zinc-950 dark:text-white mr-1.5">
                        {activePost.author.username}
                      </span>
                      {renderRichCaption(activePost.caption, openProfile)}
                      <div className="mt-1 text-[11px] text-zinc-400">
                        {formatRelativeTime(activePost.createdAt)}
                      </div>
                    </div>
                  </div>
                )}

                {comments.length === 0 ? (
                  <p className="text-center py-8 text-xs text-zinc-400">
                    Hali izohlar yo‘q. Birinchi bo‘lib fikr bildiring!
                  </p>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => openProfile(c.author.username)}
                          className="cursor-pointer shrink-0"
                        >
                          <Avatar src={c.author.avatarUrl} alt={c.author.fullName} size="sm" />
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-snug">
                            <button
                              type="button"
                              onClick={() => openProfile(c.author.username)}
                              className="font-semibold text-zinc-950 dark:text-white hover:underline mr-1.5 cursor-pointer"
                            >
                              {c.author.username}
                            </button>
                            {c.text}
                          </p>
                          <div className="mt-1 flex items-center gap-3 text-[11px] text-zinc-400">
                            <span>{formatRelativeTime(c.createdAt)}</span>
                            {c.likesCount > 0 && (
                              <span className="tabular-nums">{c.likesCount} layk</span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setReplyTo({ id: c.id, username: c.author.username })
                              }
                              className="font-medium hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                            >
                              Javob berish
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleLikeComment(c.id)}
                          className="p-1 text-zinc-400 hover:text-rose-500 cursor-pointer shrink-0"
                          aria-label="Izohga layk"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              c.isLiked ? 'text-rose-500 fill-rose-500' : ''
                            }`}
                          />
                        </button>
                      </div>

                      {/* Nested replies */}
                      {c.replies && c.replies.length > 0 && (
                        <div className="pl-9 space-y-2.5">
                          {c.replies.map((r) => (
                            <div key={r.id} className="flex items-start gap-2">
                              <Avatar src={r.author.avatarUrl} alt={r.author.fullName} size="xs" />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs text-zinc-800 dark:text-zinc-200 leading-snug">
                                  <button
                                    type="button"
                                    onClick={() => openProfile(r.author.username)}
                                    className="font-semibold text-zinc-950 dark:text-white hover:underline mr-1.5 cursor-pointer"
                                  >
                                    {r.author.username}
                                  </button>
                                  {r.text}
                                </p>
                                <div className="mt-0.5 text-[10px] text-zinc-400">
                                  {formatRelativeTime(r.createdAt)}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Actions + Add Comment */}
              <div className="border-t border-zinc-200 dark:border-zinc-800 px-4 py-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void toggleLikePost(activePost.id)}
                      className="cursor-pointer"
                    >
                      <Heart
                        className={`w-6 h-6 ${
                          activePost.isLiked
                            ? 'text-rose-500 fill-rose-500'
                            : 'text-zinc-800 dark:text-zinc-200'
                        }`}
                      />
                    </button>
                    <MessageCircle className="w-6 h-6 text-zinc-800 dark:text-zinc-200" />
                    <button
                      type="button"
                      onClick={() => setSharePost(activePost)}
                      className="cursor-pointer"
                    >
                      <Send className="w-6 h-6 text-zinc-800 dark:text-zinc-200" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleSavePost(activePost.id)}
                    className="cursor-pointer"
                  >
                    <Bookmark
                      className={`w-6 h-6 ${
                        activePost.isSaved
                          ? 'text-zinc-950 dark:text-white fill-current'
                          : 'text-zinc-800 dark:text-zinc-200'
                      }`}
                    />
                  </button>
                </div>

                <div className="text-xs font-semibold text-zinc-950 dark:text-white tabular-nums">
                  {formatCount(activePost.likesCount)} ta layk
                </div>

                {replyTo && (
                  <div className="flex items-center justify-between text-xs text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/30 px-2.5 py-1 rounded-lg">
                    <span>@{replyTo.username}ga javob yozilmoqda</span>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      className="text-zinc-500 hover:text-zinc-800 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Izoh yozing..."
                    className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none py-1"
                  />
                  <button
                    type="submit"
                    disabled={!commentText.trim() || submitting}
                    className="text-xs font-semibold text-sky-500 hover:text-sky-600 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    Yuborish
                  </button>
                </form>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
