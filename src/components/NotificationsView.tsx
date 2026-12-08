import { useEffect, useState } from 'react';
import { CheckCheck, Heart, MessageCircle, UserPlus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRelativeTime } from '../lib/format';
import { useAppStore } from '../store/useAppStore';
import type { NotificationDTO } from '../types';
import { Avatar, VerifiedBadge } from './Avatar';

export function NotificationsView() {
  const openProfile = useAppStore((s) => s.openProfile);
  const openReel = useAppStore((s) => s.openReel);
  const setActivePostModalId = useAppStore((s) => s.setActivePostModalId);
  const refreshAuthUser = useAppStore((s) => s.refreshAuthUser);

  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ notifications: NotificationDTO[] }>('/api/notifications');
      setItems(res.notifications);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications();
  }, []);

  const markAllRead = async () => {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      await refreshAuthUser();
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold text-zinc-950 dark:text-white">
          Bildirishnomalar
        </h2>
        {items.some((n) => !n.read) && (
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Barchasini o‘qilgan deb belgilash</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800/70 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="px-4 py-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-zinc-200 dark:bg-zinc-800" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-48 rounded bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-3 w-20 rounded bg-zinc-200 dark:bg-zinc-800" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="py-20 text-center space-y-2 bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-2xl">
          <Heart className="w-8 h-8 mx-auto text-zinc-400" />
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Hali bildirishnomalar yo‘q
          </p>
          <p className="text-xs text-zinc-500">
            Layklar, izohlar va yangi obunachilar shu yerda ko‘rinadi.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800/70 overflow-hidden">
          {items.map((n) => (
            <div
              key={n.id}
              className={`px-4 py-3.5 flex items-center justify-between gap-3 transition-colors ${
                !n.read ? 'bg-sky-50/60 dark:bg-sky-950/20' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => openProfile(n.actor.username)}
                  className="relative shrink-0 cursor-pointer"
                >
                  <Avatar src={n.actor.avatarUrl} alt={n.actor.fullName} size="md" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center">
                    {n.type === 'follow' ? (
                      <UserPlus className="w-3 h-3 text-sky-500" />
                    ) : n.type === 'comment' ? (
                      <MessageCircle className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Heart className="w-3 h-3 text-rose-500 fill-rose-500" />
                    )}
                  </span>
                </button>

                <div className="min-w-0 text-sm">
                  <button
                    type="button"
                    onClick={() => openProfile(n.actor.username)}
                    className="font-semibold text-zinc-950 dark:text-white hover:underline mr-1 cursor-pointer inline-flex items-center gap-1"
                  >
                    <span>{n.actor.username}</span>
                    {n.actor.isVerified && <VerifiedBadge />}
                  </button>
                  <span className="text-zinc-600 dark:text-zinc-300">
                    {n.type === 'comment' ? `izoh qoldirdi: “${n.text}”` : n.text}
                  </span>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    {formatRelativeTime(n.createdAt)}
                  </div>
                </div>
              </div>

              {(n.postId || n.reelId) && n.postThumbnail ? (
                <button
                  type="button"
                  onClick={() => {
                    if (n.reelId) openReel(n.reelId);
                    else if (n.postId) setActivePostModalId(n.postId);
                  }}
                  className="w-11 h-11 rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-800 shrink-0 cursor-pointer border border-zinc-200 dark:border-zinc-700"
                >
                  <img
                    src={n.postThumbnail}
                    alt="Media"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ) : n.type === 'follow' ? (
                <button
                  type="button"
                  onClick={() => openProfile(n.actor.username)}
                  className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-200 shrink-0 cursor-pointer"
                >
                  Profil
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
