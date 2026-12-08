import {
  Clapperboard,
  Compass,
  Heart,
  Home,
  LogOut,
  MessageCircle,
  Moon,
  PlusSquare,
  Search,
  Sun,
} from 'lucide-react';
import { useAppStore, type NavTab } from '../store/useAppStore';
import { Avatar } from './Avatar';

export function SidebarNav() {
  const user = useAppStore((s) => s.user);
  const activeTab = useAppStore((s) => s.activeTab);
  const theme = useAppStore((s) => s.theme);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setCreateModalMode = useAppStore((s) => s.setCreateModalMode);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const logout = useAppStore((s) => s.logout);

  if (!user) return null;

  const navItems: {
    id: NavTab;
    label: string;
    icon: typeof Home;
    badge?: number;
  }[] = [
    { id: 'home', label: 'Asosiy', icon: Home },
    { id: 'explore', label: 'Qidiruv', icon: Search },
    { id: 'reels', label: 'Reels', icon: Clapperboard },
    {
      id: 'messages',
      label: 'Xabarlar',
      icon: MessageCircle,
      badge: user.unreadMessagesCount,
    },
    {
      id: 'notifications',
      label: 'Bildirishnoma',
      icon: Heart,
      badge: user.unreadNotificationsCount,
    },
  ];

  return (
    <>
      {/* Desktop / Tablet Left Sidebar */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 z-30 w-[76px] xl:w-[244px] flex-col justify-between border-r border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 px-3 py-6">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="w-full flex items-center justify-center xl:justify-start px-3 py-2 cursor-pointer"
          >
            <span className="font-wordmark italic text-2xl font-bold tracking-tight text-zinc-950 dark:text-white xl:hidden">
              K
            </span>
            <span className="hidden xl:inline font-wordmark italic text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Kadr
            </span>
          </button>

          <nav className="space-y-1.5" aria-label="Asosiy navigatsiya">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[46px] px-3 rounded-xl flex items-center justify-center xl:justify-start gap-4 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-zinc-100 dark:bg-zinc-900 font-semibold text-zinc-950 dark:text-white'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100/70 dark:hover:bg-zinc-900/60'
                  }`}
                >
                  <span className="relative inline-flex shrink-0">
                    <Icon
                      className="w-6 h-6"
                      strokeWidth={isActive ? 2.4 : 1.8}
                      fill={isActive && item.id === 'notifications' ? 'currentColor' : 'none'}
                    />
                    {!!item.badge && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    )}
                  </span>
                  <span className="hidden xl:inline text-[15px] whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setCreateModalMode('post')}
              className="w-full min-h-[46px] px-3 rounded-xl flex items-center justify-center xl:justify-start gap-4 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100/70 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer"
            >
              <PlusSquare className="w-6 h-6 shrink-0" strokeWidth={1.8} />
              <span className="hidden xl:inline text-[15px] whitespace-nowrap">Yaratish</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`w-full min-h-[46px] px-3 rounded-xl flex items-center justify-center xl:justify-start gap-4 transition-colors cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-zinc-100 dark:bg-zinc-900 font-semibold text-zinc-950 dark:text-white'
                  : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100/70 dark:hover:bg-zinc-900/60'
              }`}
            >
              <Avatar src={user.avatarUrl} alt={user.fullName} size="xs" />
              <span className="hidden xl:inline text-[15px] whitespace-nowrap">Profil</span>
            </button>
          </nav>
        </div>

        {/* Bottom Controls: Theme & Logout */}
        <div className="space-y-1.5 pt-4 border-t border-zinc-100 dark:border-zinc-900">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full min-h-[44px] px-3 rounded-xl flex items-center justify-center xl:justify-start gap-4 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/70 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer"
          >
            {theme === 'light' ? (
              <Moon className="w-5 h-5 shrink-0" />
            ) : (
              <Sun className="w-5 h-5 shrink-0" />
            )}
            <span className="hidden xl:inline text-sm whitespace-nowrap">
              {theme === 'light' ? 'Tungi rejim' : 'Kunduzgi rejim'}
            </span>
          </button>

          <button
            type="button"
            onClick={logout}
            className="w-full min-h-[44px] px-3 rounded-xl flex items-center justify-center xl:justify-start gap-4 text-zinc-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span className="hidden xl:inline text-sm whitespace-nowrap">Chiqish</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sticky Top Header (<= 52px) */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] px-4 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="font-wordmark italic text-2xl font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0"
        >
          Kadr
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-700 dark:text-zinc-300"
            aria-label="Mavzuni almashtirish"
          >
            {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className="relative min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-700 dark:text-zinc-300"
            aria-label="Bildirishnomalar"
          >
            <Heart
              className="w-6 h-6"
              fill={activeTab === 'notifications' ? 'currentColor' : 'none'}
            />
            {user.unreadNotificationsCount > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-zinc-950" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className="relative min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-700 dark:text-zinc-300"
            aria-label="Xabarlar"
          >
            <MessageCircle className="w-6 h-6" />
            {user.unreadMessagesCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {user.unreadMessagesCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar: Home, Explore, Create, Reels, Profile */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-[56px] bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-5 items-center"
        aria-label="Mobil navigatsiya"
      >
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="h-full flex items-center justify-center text-zinc-800 dark:text-zinc-200"
          aria-label="Asosiy"
        >
          <Home className="w-6 h-6" strokeWidth={activeTab === 'home' ? 2.5 : 1.7} />
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('explore')}
          className="h-full flex items-center justify-center text-zinc-800 dark:text-zinc-200"
          aria-label="Kashfiyot"
        >
          <Compass className="w-6 h-6" strokeWidth={activeTab === 'explore' ? 2.5 : 1.7} />
        </button>
        <button
          type="button"
          onClick={() => setCreateModalMode('post')}
          className="h-full flex items-center justify-center text-zinc-800 dark:text-zinc-200"
          aria-label="Yaratish"
        >
          <PlusSquare className="w-6 h-6" strokeWidth={1.8} />
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reels')}
          className="h-full flex items-center justify-center text-zinc-800 dark:text-zinc-200"
          aria-label="Reels"
        >
          <Clapperboard className="w-6 h-6" strokeWidth={activeTab === 'reels' ? 2.5 : 1.7} />
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className="h-full flex items-center justify-center"
          aria-label="Profil"
        >
          <div
            className={`rounded-full p-0.5 ${
              activeTab === 'profile' ? 'ring-2 ring-zinc-950 dark:ring-white' : ''
            }`}
          >
            <Avatar src={user.avatarUrl} alt={user.fullName} size="xs" />
          </div>
        </button>
      </nav>
    </>
  );
}
