import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Eye, Pause, Play, Send, Trash2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRelativeTime, getFilterCss } from '../lib/format';
import { useAppStore } from '../store/useAppStore';
import { Avatar, VerifiedBadge } from './Avatar';

const STORY_DURATION_MS = 5500;

export function StoryViewerModal() {
  const user = useAppStore((s) => s.user);
  const storyGroups = useAppStore((s) => s.storyGroups);
  const viewer = useAppStore((s) => s.activeStoryViewer);
  const openStoryViewer = useAppStore((s) => s.openStoryViewer);
  const closeStoryViewer = useAppStore((s) => s.closeStoryViewer);
  const markStoryViewedLocal = useAppStore((s) => s.markStoryViewedLocal);
  const fetchStories = useAppStore((s) => s.fetchStories);
  const openProfile = useAppStore((s) => s.openProfile);
  const showToast = useAppStore((s) => s.showToast);

  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const currentGroup = viewer ? storyGroups[viewer.groupIndex] : undefined;
  const currentStory =
    viewer && currentGroup ? currentGroup.stories[viewer.storyIndex] : undefined;

  const goNext = useCallback(() => {
    if (!viewer || !currentGroup) return;
    if (viewer.storyIndex + 1 < currentGroup.stories.length) {
      openStoryViewer(viewer.groupIndex, viewer.storyIndex + 1);
    } else if (viewer.groupIndex + 1 < storyGroups.length) {
      openStoryViewer(viewer.groupIndex + 1, 0);
    } else {
      closeStoryViewer();
    }
  }, [viewer, currentGroup, storyGroups.length, openStoryViewer, closeStoryViewer]);

  const goPrev = useCallback(() => {
    if (!viewer) return;
    if (viewer.storyIndex > 0) {
      openStoryViewer(viewer.groupIndex, viewer.storyIndex - 1);
    } else if (viewer.groupIndex > 0) {
      const prevGroup = storyGroups[viewer.groupIndex - 1];
      openStoryViewer(viewer.groupIndex - 1, Math.max(0, prevGroup.stories.length - 1));
    }
  }, [viewer, storyGroups, openStoryViewer]);

  // Mark story viewed
  useEffect(() => {
    if (!currentStory) return;
    setProgress(0);
    if (!currentStory.isViewed) {
      markStoryViewedLocal(currentStory.id);
      void apiFetch(`/api/stories/${currentStory.id}/view`, { method: 'POST' }).catch(() => {});
    }
  }, [currentStory?.id]);

  // Timer tick
  useEffect(() => {
    if (!currentStory || paused) return;
    const stepMs = 50;
    const increment = (stepMs / STORY_DURATION_MS) * 100;
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev + increment >= 100) {
          clearInterval(timer);
          goNext();
          return 100;
        }
        return prev + increment;
      });
    }, stepMs);
    return () => clearInterval(timer);
  }, [currentStory?.id, paused, goNext]);

  // Keyboard navigation
  useEffect(() => {
    if (!viewer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeStoryViewer();
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewer, closeStoryViewer, goNext, goPrev]);

  if (!viewer || !currentGroup || !currentStory) return null;

  const isOwn = user?.id === currentGroup.user.id;

  const sendReaction = async (text: string) => {
    if (!text.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      await apiFetch(`/api/stories/${currentStory.id}/react`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setReplyText('');
      showToast('Javob yuborildi');
    } catch {
      showToast('Xatolik yuz berdi');
    } finally {
      setSendingReply(false);
    }
  };

  const handleReplySubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendReaction(replyText);
  };

  const handleDeleteStory = async () => {
    try {
      await apiFetch(`/api/stories/${currentStory.id}`, { method: 'DELETE' });
      await fetchStories();
      showToast('Hikoya o‘chirildi');
      closeStoryViewer();
    } catch {
      showToast('O‘chirishda xatolik');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/95 backdrop-blur-md flex items-center justify-center p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Hikoya ko‘ruvchi"
    >
      {/* Close Button (Desktop) */}
      <button
        type="button"
        onClick={closeStoryViewer}
        className="hidden md:flex fixed top-5 right-5 z-50 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center cursor-pointer transition-colors"
        aria-label="Yopish"
      >
        <X className="w-5 h-5" />
      </button>

      {/* Prev Group/Story Desktop */}
      <button
        type="button"
        onClick={goPrev}
        className="hidden md:flex mr-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center cursor-pointer transition-colors shrink-0"
        aria-label="Oldingi hikoya"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      {/* Story Card Frame */}
      <div className="relative w-full h-full md:h-[88vh] md:max-w-[430px] md:rounded-2xl overflow-hidden bg-zinc-900 flex flex-col justify-between select-none">
        {/* Background Media */}
        <div
          className="absolute inset-0 bg-black flex items-center justify-center"
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
        >
          {currentStory.mediaType === 'video' ? (
            <video
              src={currentStory.mediaUrl}
              autoPlay
              playsInline
              loop
              className="w-full h-full object-cover"
              style={{ filter: getFilterCss(currentStory.filter) }}
            />
          ) : (
            <img
              src={currentStory.mediaUrl}
              alt={currentStory.caption || currentGroup.user.username}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              style={{ filter: getFilterCss(currentStory.filter) }}
            />
          )}
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/75 via-black/30 to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none" />
        </div>

        {/* Left / Right Tap Zones */}
        <div className="absolute inset-y-20 inset-x-0 z-10 grid grid-cols-3">
          <button
            type="button"
            onClick={goPrev}
            className="h-full cursor-pointer focus:outline-none"
            aria-label="Oldingi"
          />
          <div />
          <button
            type="button"
            onClick={goNext}
            className="h-full cursor-pointer focus:outline-none"
            aria-label="Keyingi"
          />
        </div>

        {/* Top Progress Bars + Author Header */}
        <div className="relative z-20 p-3.5 space-y-3">
          <div className="flex items-center gap-1.5">
            {currentGroup.stories.map((s, idx) => {
              const fillWidth =
                idx < viewer.storyIndex
                  ? 100
                  : idx === viewer.storyIndex
                    ? progress
                    : 0;
              return (
                <div
                  key={s.id}
                  className="flex-1 h-[3px] rounded-full bg-white/30 overflow-hidden"
                >
                  <div
                    className="h-full bg-white transition-none"
                    style={{ width: `${fillWidth}%` }}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                closeStoryViewer();
                openProfile(currentGroup.user.username);
              }}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer"
            >
              <Avatar src={currentGroup.user.avatarUrl} alt={currentGroup.user.fullName} size="sm" />
              <div className="text-left min-w-0">
                <div className="flex items-center gap-1 text-white text-sm font-semibold truncate">
                  <span className="truncate">{currentGroup.user.username}</span>
                  {currentGroup.user.isVerified && <VerifiedBadge />}
                </div>
                <div className="text-[11px] text-white/75">
                  {formatRelativeTime(currentStory.createdAt)}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="w-9 h-9 rounded-full text-white/90 hover:bg-white/10 flex items-center justify-center cursor-pointer"
                aria-label={paused ? 'Davom ettirish' : 'To‘xtatish'}
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
              {isOwn && (
                <button
                  type="button"
                  onClick={handleDeleteStory}
                  className="w-9 h-9 rounded-full text-white/90 hover:bg-rose-500/80 flex items-center justify-center cursor-pointer"
                  aria-label="Hikoyani o‘chirish"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={closeStoryViewer}
                className="md:hidden w-9 h-9 rounded-full text-white flex items-center justify-center"
                aria-label="Yopish"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Caption & Reply / Views */}
        <div className="relative z-20 p-4 space-y-3">
          {currentStory.caption && (
            <p className="text-sm text-white/95 drop-shadow-sm leading-snug">
              {currentStory.caption}
            </p>
          )}

          {isOwn ? (
            <div className="flex items-center justify-between text-xs text-white/85 pt-1">
              <span className="flex items-center gap-1.5 tabular-nums">
                <Eye className="w-4 h-4" />
                {currentStory.viewsCount} ta ko‘rish
              </span>
              <span className="text-white/60">24 soatlik hikoya</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                {['❤️', '🔥', '👏', '😍'].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => void sendReaction(emoji)}
                    className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm flex items-center justify-center text-base transition-transform active:scale-90 cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <form onSubmit={handleReplySubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onFocus={() => setPaused(true)}
                  onBlur={() => setPaused(false)}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`${currentGroup.user.username}ga javob yozish...`}
                  className="flex-1 h-10 px-4 rounded-full bg-white/10 border border-white/25 text-sm text-white placeholder:text-white/60 focus:outline-none focus:border-white/60"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim() || sendingReply}
                  className="w-10 h-10 rounded-full bg-sky-500 hover:bg-sky-600 disabled:opacity-40 text-white flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Yuborish"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Next Group/Story Desktop */}
      <button
        type="button"
        onClick={goNext}
        className="hidden md:flex ml-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center cursor-pointer transition-colors shrink-0"
        aria-label="Keyingi hikoya"
      >
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
}
