/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { CreateStudioModal } from './components/CreateStudioModal';
import { ExploreView } from './components/ExploreView';
import { HomeFeedView } from './components/HomeFeedView';
import { MessagesView } from './components/MessagesView';
import { NotificationsView } from './components/NotificationsView';
import { PostDetailModal } from './components/PostDetailModal';
import { ProfileView } from './components/ProfileView';
import { ReelsView } from './components/ReelsView';
import { ShareModal } from './components/ShareModal';
import { SidebarNav } from './components/SidebarNav';
import { StoryViewerModal } from './components/StoryViewerModal';
import { useAppStore } from './store/useAppStore';

export default function App() {
  const user = useAppStore((s) => s.user);
  const authReady = useAppStore((s) => s.authReady);
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const initApp = useAppStore((s) => s.initApp);
  const toast = useAppStore((s) => s.toast);

  const [exploreTag, setExploreTag] = useState('');

  useEffect(() => {
    void initApp();
  }, [initApp]);

  const handleHashtagClick = (tag: string) => {
    setExploreTag(tag);
    setActiveTab('explore');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-white dark:bg-zinc-950 flex flex-col items-center justify-center gap-3">
        <span className="font-wordmark italic text-4xl font-bold text-zinc-950 dark:text-white">
          Kadr
        </span>
        <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50">
      {!user ? (
        <AuthScreen />
      ) : (
        <div className="min-h-screen pb-14 md:pb-0 md:pl-[76px] xl:pl-[244px]">
          <SidebarNav />

          <main className="min-h-screen">
            {activeTab === 'home' && <HomeFeedView onHashtagClick={handleHashtagClick} />}
            {activeTab === 'explore' && <ExploreView initialTag={exploreTag} />}
            {activeTab === 'reels' && <ReelsView onHashtagClick={handleHashtagClick} />}
            {activeTab === 'messages' && <MessagesView />}
            {activeTab === 'notifications' && <NotificationsView />}
            {activeTab === 'profile' && <ProfileView />}
          </main>

          {/* Global Modals */}
          <StoryViewerModal />
          <PostDetailModal />
          <CreateStudioModal />
          <ShareModal />
        </div>
      )}

      {/* Global Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-semibold shadow-lg pointer-events-none whitespace-nowrap">
          {toast.message}
        </div>
      )}
    </div>
  );
}
