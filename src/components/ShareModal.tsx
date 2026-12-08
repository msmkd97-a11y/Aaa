import { useEffect, useState } from 'react';
import { Check, Copy, Search, Send, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAppStore } from '../store/useAppStore';
import type { PublicUser } from '../types';
import { Avatar } from './Avatar';

export function ShareModal() {
  const shareTarget = useAppStore((s) => s.shareTarget);
  const setSharePost = useAppStore((s) => s.setSharePost);
  const showToast = useAppStore((s) => s.showToast);

  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [sentIds, setSentIds] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!shareTarget) return;
    setSentIds([]);
    setCopied(false);
    setNote('');
    const t = setTimeout(() => {
      void apiFetch<{ users: PublicUser[] }>(`/api/users/search?q=${encodeURIComponent(query)}`)
        .then((res) => setUsers(res.users))
        .catch(() => {});
    }, 150);
    return () => clearTimeout(t);
  }, [shareTarget, query]);

  if (!shareTarget) return null;

  const isReel = shareTarget.kind === 'reel';

  const handleSendTo = async (recipientId: string) => {
    try {
      await apiFetch(`/api/messages/threads/${recipientId}`, {
        method: 'POST',
        body: JSON.stringify({
          text: note.trim() || (isReel ? 'Sizga Reel ulashdi' : 'Sizga post ulashdi'),
          sharedPostId: isReel ? undefined : shareTarget.item.id,
          sharedReelId: isReel ? shareTarget.item.id : undefined,
        }),
      });
      setSentIds((prev) => [...prev, recipientId]);
      showToast(isReel ? 'Reel xabar orqali yuborildi' : 'Post xabar orqali yuborildi');
    } catch {
      showToast('Yuborishda xatolik');
    }
  };

  const handleCopy = async () => {
    try {
      const param = isReel ? `reel=${shareTarget.item.id}` : `post=${shareTarget.item.id}`;
      await navigator.clipboard.writeText(`${window.location.origin}/?${param}`);
      setCopied(true);
      showToast('Havola nusxalandi');
    } catch {
      showToast('Havolani nusxalab bo‘lmadi');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setSharePost(null)}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
            {isReel ? 'Reelni ulashish' : 'Postni ulashish'}
          </h3>
          <button
            type="button"
            onClick={() => setSharePost(null)}
            className="p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Do‘stingizni qidiring..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white focus:outline-none"
            />
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Xabar qo‘shish (ixtiyoriy)..."
            className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none"
          />

          <div className="max-h-60 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/60">
            {users.map((u) => {
              const sent = sentIds.includes(u.id);
              return (
                <div key={u.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar src={u.avatarUrl} alt={u.fullName} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                        {u.fullName}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">@{u.username}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={sent}
                    onClick={() => void handleSendTo(u.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                      sent
                        ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                        : 'bg-sky-500 hover:bg-sky-600 text-white'
                    }`}
                  >
                    {sent ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                    <span>{sent ? 'Yuborildi' : 'Yuborish'}</span>
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="w-full h-10 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Havola nusxalandi' : 'Havolani nusxalash'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
