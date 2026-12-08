import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { Avatar } from './Avatar';

export function StoriesBar() {
  const user = useAppStore((s) => s.user);
  const storyGroups = useAppStore((s) => s.storyGroups);
  const openStoryViewer = useAppStore((s) => s.openStoryViewer);
  const setCreateModalMode = useAppStore((s) => s.setCreateModalMode);
  const scrollRef = useRef<HTMLDivElement>(null);

  if (!user) return null;

  const myGroupIndex = storyGroups.findIndex((g) => g.user.id === user.id);
  const myGroup = myGroupIndex !== -1 ? storyGroups[myGroupIndex] : null;
  const friendGroups = storyGroups
    .map((g, index) => ({ group: g, index }))
    .filter((item) => item.group.user.id !== user.id);

  const scrollBy = (dx: number) => {
    scrollRef.current?.scrollBy({ left: dx, behavior: 'smooth' });
  };

  return (
    <section
      aria-label="Hikoyalar"
      className="relative bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-3 py-3.5"
    >
      <div
        ref={scrollRef}
        className="flex items-start gap-4 overflow-x-auto no-scrollbar scroll-smooth"
      >
        {/* Own Story Slot */}
        <div className="flex flex-col items-center gap-1.5 shrink-0 w-[68px]">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                if (myGroup) {
                  openStoryViewer(myGroupIndex, 0);
                } else {
                  setCreateModalMode('story');
                }
              }}
              className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-full"
              aria-label="Sizning hikoyangiz"
            >
              <Avatar
                src={user.avatarUrl}
                alt={user.fullName}
                size="lg"
                storyState={myGroup ? (myGroup.hasUnseen ? 'unseen' : 'seen') : 'none'}
              />
            </button>
            <button
              type="button"
              onClick={() => setCreateModalMode('story')}
              className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-sky-500 hover:bg-sky-600 text-white border-2 border-white dark:border-zinc-900 flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Yangi hikoya qo‘shish"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            </button>
          </div>
          <span className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate w-full text-center">
            Hikoyangiz
          </span>
        </div>

        {/* Friends Stories */}
        {friendGroups.map(({ group, index }) => (
          <button
            key={group.user.id}
            type="button"
            onClick={() => openStoryViewer(index, 0)}
            className="flex flex-col items-center gap-1.5 shrink-0 w-[68px] cursor-pointer group focus-visible:outline-none"
          >
            <div className="transition-transform duration-150 group-hover:scale-[1.03]">
              <Avatar
                src={group.user.avatarUrl}
                alt={group.user.fullName}
                size="lg"
                storyState={group.hasUnseen ? 'unseen' : 'seen'}
              />
            </div>
            <span
              className={`text-[11px] truncate w-full text-center ${
                group.hasUnseen
                  ? 'font-medium text-zinc-900 dark:text-zinc-100'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {group.user.username}
            </span>
          </button>
        ))}
      </div>

      {/* Desktop horizontal arrows */}
      {friendGroups.length > 5 && (
        <>
          <button
            type="button"
            onClick={() => scrollBy(-240)}
            className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/95 dark:bg-zinc-800/95 shadow-md border border-zinc-200 dark:border-zinc-700 items-center justify-center text-zinc-700 dark:text-zinc-200 hover:scale-105 transition-transform cursor-pointer"
            aria-label="Oldingi hikoyalar"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(240)}
            className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/95 dark:bg-zinc-800/95 shadow-md border border-zinc-200 dark:border-zinc-700 items-center justify-center text-zinc-700 dark:text-zinc-200 hover:scale-105 transition-transform cursor-pointer"
            aria-label="Keyingi hikoyalar"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </>
      )}
    </section>
  );
}
