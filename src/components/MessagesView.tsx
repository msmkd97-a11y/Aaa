import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Clapperboard,
  Heart,
  Image as ImageIcon,
  MessageSquarePlus,
  Search,
  Send,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRelativeTime } from '../lib/format';
import { useAppStore } from '../store/useAppStore';
import type { ConversationThreadDTO, DirectMessageDTO, PublicUser } from '../types';
import { Avatar, VerifiedBadge } from './Avatar';

export function MessagesView() {
  const currentUser = useAppStore((s) => s.user);
  const activeChatUserId = useAppStore((s) => s.activeChatUserId);
  const openChatWith = useAppStore((s) => s.openChatWith);
  const openProfile = useAppStore((s) => s.openProfile);
  const openReel = useAppStore((s) => s.openReel);
  const setActivePostModalId = useAppStore((s) => s.setActivePostModalId);
  const refreshAuthUser = useAppStore((s) => s.refreshAuthUser);
  const showToast = useAppStore((s) => s.showToast);

  const [threads, setThreads] = useState<ConversationThreadDTO[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(activeChatUserId);
  const [participant, setParticipant] = useState<PublicUser | null>(null);
  const [messages, setMessages] = useState<DirectMessageDTO[]>([]);
  const [isOtherTyping, setIsOtherTyping] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  // Start new chat search
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchUsers, setSearchUsers] = useState<PublicUser[]>([]);

  const endRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const lastTypingPingRef = useRef<number>(0);

  const loadThreads = async () => {
    try {
      const res = await apiFetch<{ threads: ConversationThreadDTO[] }>('/api/messages/threads');
      setThreads(res.threads);
      if (!selectedUserId && res.threads.length > 0 && window.innerWidth >= 768) {
        setSelectedUserId(res.threads[0].participant.id);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadThreads();
  }, []);

  useEffect(() => {
    if (activeChatUserId) setSelectedUserId(activeChatUserId);
  }, [activeChatUserId]);

  const loadConversation = async (uid: string) => {
    try {
      const res = await apiFetch<{
        participant: PublicUser;
        messages: DirectMessageDTO[];
        isOtherTyping: boolean;
      }>(`/api/messages/threads/${uid}`);
      setParticipant(res.participant);
      setMessages(res.messages);
      setIsOtherTyping(Boolean(res.isOtherTyping));
      await refreshAuthUser();
      setThreads((prev) =>
        prev.map((t) => (t.participant.id === uid ? { ...t, unreadCount: 0 } : t))
      );
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!selectedUserId) return;
    void loadConversation(selectedUserId);
    const poll = setInterval(() => {
      void loadConversation(selectedUserId);
    }, 2500);
    return () => clearInterval(poll);
  }, [selectedUserId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isOtherTyping]);

  useEffect(() => {
    if (!newChatOpen) return;
    const t = setTimeout(() => {
      void apiFetch<{ users: PublicUser[] }>(
        `/api/users/search?q=${encodeURIComponent(searchQuery)}`
      )
        .then((res) => setSearchUsers(res.users.filter((u) => u.id !== currentUser?.id)))
        .catch(() => {});
    }, 150);
    return () => clearTimeout(t);
  }, [newChatOpen, searchQuery, currentUser?.id]);

  const pingTyping = (uid: string) => {
    const now = Date.now();
    if (now - lastTypingPingRef.current < 2000) return;
    lastTypingPingRef.current = now;
    void apiFetch(`/api/messages/threads/${uid}/typing`, { method: 'POST' }).catch(() => {});
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !text.trim() || sending) return;
    setSending(true);
    try {
      const res = await apiFetch<{ message: DirectMessageDTO }>(
        `/api/messages/threads/${selectedUserId}`,
        {
          method: 'POST',
          body: JSON.stringify({ text: text.trim() }),
        }
      );
      setMessages((prev) => [...prev, res.message]);
      setText('');
      void loadThreads();
    } catch {
      showToast('Xabar yuborishda xatolik');
    } finally {
      setSending(false);
    }
  };

  const handleImagePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedUserId) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setSending(true);
      try {
        const up = await apiFetch<{ url: string }>('/api/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl: reader.result }),
        });
        const res = await apiFetch<{ message: DirectMessageDTO }>(
          `/api/messages/threads/${selectedUserId}`,
          {
            method: 'POST',
            body: JSON.stringify({ imageUrl: up.url, text: text.trim() }),
          }
        );
        setMessages((prev) => [...prev, res.message]);
        setText('');
        void loadThreads();
      } catch {
        showToast('Rasm yuborishda xatolik');
      } finally {
        setSending(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleMessageLike = async (msgId: string) => {
    try {
      const res = await apiFetch<{ isLiked: boolean }>(`/api/messages/${msgId}/like`, {
        method: 'POST',
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, isLiked: res.isLiked } : m))
      );
    } catch {
      // ignore
    }
  };

  if (!currentUser) return null;

  return (
    <div className="max-w-5xl mx-auto px-0 md:px-4 py-0 md:py-6 h-[calc(100vh-108px)] md:h-[calc(100vh-24px)]">
      <div className="h-full bg-white dark:bg-zinc-900/70 md:border border-zinc-200 dark:border-zinc-800 md:rounded-2xl overflow-hidden grid md:grid-cols-[320px_1fr]">
        {/* Left: Threads List */}
        <div
          className={`border-r border-zinc-200 dark:border-zinc-800 flex flex-col ${
            selectedUserId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="px-4 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-white">
              {currentUser.username}
            </h2>
            <button
              type="button"
              onClick={() => setNewChatOpen((v) => !v)}
              className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 cursor-pointer"
              aria-label="Yangi xabar"
            >
              <MessageSquarePlus className="w-5 h-5" />
            </button>
          </div>

          {newChatOpen && (
            <div className="p-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Foydalanuvchini tanlang..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none"
                />
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {searchUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setSelectedUserId(u.id);
                      openChatWith(u.id);
                      setNewChatOpen(false);
                    }}
                    className="w-full px-2 py-1.5 rounded-lg hover:bg-white dark:hover:bg-zinc-800 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <Avatar src={u.avatarUrl} alt={u.fullName} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                        {u.username}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">{u.fullName}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/50">
            {threads.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                Hali suhbatlar yo‘q. Yuqoridagi tugma orqali yangi suhbat boshlang.
              </div>
            ) : (
              threads.map((t) => {
                const active = selectedUserId === t.participant.id;
                return (
                  <button
                    key={t.participant.id}
                    type="button"
                    onClick={() => setSelectedUserId(t.participant.id)}
                    className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-zinc-100 dark:bg-zinc-800/80'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                    }`}
                  >
                    <Avatar src={t.participant.avatarUrl} alt={t.participant.fullName} size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                          {t.participant.username}
                        </span>
                        <span className="text-[11px] text-zinc-400 shrink-0">
                          {formatRelativeTime(t.lastMessage.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p
                          className={`text-xs truncate ${
                            t.unreadCount > 0
                              ? 'font-semibold text-zinc-900 dark:text-white'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {t.lastMessage.senderId === currentUser.id ? 'Siz: ' : ''}
                          {t.lastMessage.imageUrl
                            ? 'Rasm yubordi'
                            : t.lastMessage.sharedReel
                              ? 'Reel ulashdi'
                              : t.lastMessage.text || 'Post ulashdi'}
                        </p>
                        {t.unreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-sky-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0">
                            {t.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Chat Pane */}
        <div
          className={`flex flex-col h-full min-h-0 ${
            !selectedUserId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {selectedUserId && participant ? (
            <>
              {/* Chat Header */}
              <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedUserId(null)}
                  className="md:hidden p-1.5 -ml-1 text-zinc-600 dark:text-zinc-300"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => openProfile(participant.username)}
                  className="flex items-center gap-2.5 cursor-pointer min-w-0"
                >
                  <Avatar src={participant.avatarUrl} alt={participant.fullName} size="sm" />
                  <div className="text-left min-w-0">
                    <div className="flex items-center gap-1 text-sm font-semibold text-zinc-950 dark:text-white truncate">
                      <span className="truncate">{participant.fullName}</span>
                      {participant.isVerified && <VerifiedBadge />}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      {isOtherTyping ? (
                        <span className="text-sky-500 font-medium">yozmoqda...</span>
                      ) : (
                        `@${participant.username}`
                      )}
                    </div>
                  </div>
                </button>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((m) => {
                  const isMine = m.senderId === currentUser.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        onDoubleClick={() => void toggleMessageLike(m.id)}
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm space-y-2 select-text ${
                          isMine
                            ? 'bg-sky-500 text-white rounded-br-sm'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-bl-sm'
                        }`}
                      >
                        {m.imageUrl && (
                          <img
                            src={m.imageUrl}
                            alt="Yuborilgan rasm"
                            referrerPolicy="no-referrer"
                            className="w-56 max-h-64 rounded-xl object-cover"
                          />
                        )}

                        {m.sharedPost && (
                          <button
                            type="button"
                            onClick={() => setActivePostModalId(m.sharedPost!.id)}
                            className="block w-52 rounded-xl overflow-hidden bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10 text-left cursor-pointer"
                          >
                            <div className="px-2.5 py-2 flex items-center gap-2">
                              <Avatar
                                src={m.sharedPost.authorAvatar}
                                alt={m.sharedPost.authorUsername}
                                size="xs"
                              />
                              <span className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                                {m.sharedPost.authorUsername}
                              </span>
                            </div>
                            <img
                              src={m.sharedPost.thumbnailUrl}
                              alt="Ulashilgan post"
                              referrerPolicy="no-referrer"
                              className="w-full h-36 object-cover"
                            />
                            {m.sharedPost.caption && (
                              <p className="px-2.5 py-2 text-[11px] text-zinc-600 dark:text-zinc-300 line-clamp-2">
                                {m.sharedPost.caption}
                              </p>
                            )}
                          </button>
                        )}

                        {m.sharedReel && (
                          <button
                            type="button"
                            onClick={() => openReel(m.sharedReel!.id)}
                            className="block w-48 rounded-xl overflow-hidden bg-zinc-950 border border-white/15 text-left cursor-pointer"
                          >
                            <div className="relative h-56">
                              <img
                                src={m.sharedReel.thumbnailUrl}
                                alt="Ulashilgan Reel"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />
                              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 text-white text-xs font-semibold">
                                <Clapperboard className="w-3.5 h-3.5" />
                                <span className="truncate">{m.sharedReel.authorUsername}</span>
                              </div>
                              <p className="absolute bottom-2.5 left-2.5 right-2.5 text-[11px] text-white/90 line-clamp-2">
                                {m.sharedReel.caption}
                              </p>
                            </div>
                          </button>
                        )}

                        {m.text && <p className="leading-snug break-words">{m.text}</p>}
                      </div>

                      <div className="flex items-center gap-1.5 mt-1 px-1">
                        <span className="text-[10px] text-zinc-400">
                          {formatRelativeTime(m.createdAt)}
                        </span>
                        {isMine &&
                          (m.read ? (
                            <CheckCheck className="w-3.5 h-3.5 text-sky-500" aria-label="O‘qildi" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-zinc-400" aria-label="Yuborildi" />
                          ))}
                        {m.isLiked && <Heart className="w-3 h-3 text-rose-500 fill-rose-500" />}
                      </div>
                    </div>
                  );
                })}
                {isOtherTyping && (
                  <div className="flex items-center gap-2 text-xs text-zinc-400 pl-1">
                    <span>{participant.username} yozmoqda...</span>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {/* Input Bar */}
              <form
                onSubmit={handleSend}
                className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2"
              >
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImagePick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  disabled={sending}
                  className="w-10 h-10 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Rasm yuborish"
                >
                  <ImageIcon className="w-5 h-5" />
                </button>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    if (selectedUserId) pingTyping(selectedUserId);
                  }}
                  placeholder="Xabar yozing..."
                  className="flex-1 h-10 px-4 rounded-full bg-zinc-100 dark:bg-zinc-800 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!text.trim() || sending}
                  className="w-10 h-10 rounded-full bg-sky-500 hover:bg-sky-600 disabled:opacity-40 text-white flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Yuborish"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <div className="w-14 h-14 rounded-full border-2 border-zinc-300 dark:border-zinc-700 flex items-center justify-center text-zinc-500">
                <Send className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
                Sizning xabarlaringiz
              </h3>
              <p className="text-xs text-zinc-500 max-w-xs">
                Do‘stlaringizga shaxsiy xabarlar, rasmlar, postlar va Reelslarni yuboring.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
