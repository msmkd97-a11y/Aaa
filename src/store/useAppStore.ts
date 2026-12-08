import { create } from 'zustand';
import { apiFetch, getStoredToken, setStoredToken } from '../lib/api';
import type { AuthUser, CommentDTO, PostDTO, ReelDTO, StoryGroupDTO } from '../types';

export type NavTab = 'home' | 'explore' | 'reels' | 'messages' | 'notifications' | 'profile';

interface AppState {
  user: AuthUser | null;
  authReady: boolean;
  theme: 'light' | 'dark';
  activeTab: NavTab;
  viewedUsername: string | null;
  feedMode: 'all' | 'following';
  posts: PostDTO[];
  reels: ReelDTO[];
  loadingReels: boolean;
  activeReelId: string | null;
  feedCursor: number;
  hasMorePosts: boolean;
  loadingFeed: boolean;
  storyGroups: StoryGroupDTO[];
  activeStoryViewer: { groupIndex: number; storyIndex: number } | null;
  activePostModalId: string | null;
  createModalMode: 'post' | 'story' | 'reel' | null;
  shareTarget: { kind: 'post'; item: PostDTO } | { kind: 'reel'; item: ReelDTO } | null;
  activeChatUserId: string | null;
  toast: { id: number; message: string } | null;

  initApp: () => Promise<void>;
  setSession: (user: AuthUser, token: string) => void;
  updateCurrentUser: (user: AuthUser) => void;
  logout: () => Promise<void>;
  toggleTheme: () => void;
  setActiveTab: (tab: NavTab) => void;
  openProfile: (username: string) => void;
  openReel: (reelId?: string) => void;
  openChatWith: (userId: string) => void;
  setFeedMode: (mode: 'all' | 'following') => void;
  fetchFeed: (reset?: boolean) => Promise<void>;
  fetchReels: () => Promise<void>;
  fetchStories: () => Promise<void>;
  openStoryViewer: (groupIndex: number, storyIndex?: number) => void;
  closeStoryViewer: () => void;
  markStoryViewedLocal: (storyId: string) => void;
  setActivePostModalId: (postId: string | null) => void;
  setCreateModalMode: (mode: 'post' | 'story' | 'reel' | null) => void;
  setSharePost: (post: PostDTO | null) => void;
  setShareReel: (reel: ReelDTO | null) => void;
  prependPost: (post: PostDTO) => void;
  prependReel: (reel: ReelDTO) => void;
  toggleLikePost: (postId: string, forceLike?: boolean) => Promise<void>;
  toggleSavePost: (postId: string) => Promise<void>;
  toggleLikeReel: (reelId: string, forceLike?: boolean) => Promise<void>;
  toggleSaveReel: (reelId: string) => Promise<void>;
  deleteReel: (reelId: string) => Promise<void>;
  addCommentToPost: (postId: string, text: string, parentId?: string | null) => Promise<CommentDTO | null>;
  deletePost: (postId: string) => Promise<void>;
  updatePostDetails: (postId: string, caption: string, location: string) => Promise<void>;
  toggleFollow: (userId: string) => Promise<{ isFollowing: boolean; followersCount: number } | null>;
  refreshAuthUser: () => Promise<void>;
  showToast: (message: string) => void;
}

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('kadr_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

function applyThemeClass(theme: 'light' | 'dark') {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
  try {
    localStorage.setItem('kadr_theme', theme);
  } catch {
    // ignore
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  user: null,
  authReady: false,
  theme: getInitialTheme(),
  activeTab: 'home',
  viewedUsername: null,
  feedMode: 'all',
  posts: [],
  reels: [],
  loadingReels: false,
  activeReelId: null,
  feedCursor: 0,
  hasMorePosts: true,
  loadingFeed: false,
  storyGroups: [],
  activeStoryViewer: null,
  activePostModalId: null,
  createModalMode: null,
  shareTarget: null,
  activeChatUserId: null,
  toast: null,

  initApp: async () => {
    applyThemeClass(get().theme);
    const token = getStoredToken();
    try {
      const data = await apiFetch<{ user: AuthUser }>('/api/auth/me');
      set({ user: data.user, authReady: true });
      await Promise.all([get().fetchFeed(true), get().fetchStories(), get().fetchReels()]);
    } catch {
      if (token) setStoredToken(null);
      set({ user: null, authReady: true });
    }
  },

  setSession: (user, token) => {
    setStoredToken(token);
    set({ user, authReady: true, activeTab: 'home', viewedUsername: null });
    void get().fetchFeed(true);
    void get().fetchStories();
    void get().fetchReels();
  },

  updateCurrentUser: (user) => set({ user }),

  logout: async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    set({
      user: null,
      posts: [],
      reels: [],
      storyGroups: [],
      activeTab: 'home',
      viewedUsername: null,
      activePostModalId: null,
      activeStoryViewer: null,
    });
  },

  toggleTheme: () => {
    const next = get().theme === 'light' ? 'dark' : 'light';
    applyThemeClass(next);
    set({ theme: next });
  },

  setActiveTab: (tab) => {
    set({ activeTab: tab });
    if (tab === 'profile') {
      const me = get().user;
      if (me) set({ viewedUsername: me.username });
    }
    if (tab === 'reels' && get().reels.length === 0) {
      void get().fetchReels();
    }
  },

  openProfile: (username) => {
    set({ activeTab: 'profile', viewedUsername: username, activePostModalId: null });
  },

  openReel: (reelId) => {
    set({ activeTab: 'reels', activeReelId: reelId || null, activePostModalId: null });
    if (get().reels.length === 0) {
      void get().fetchReels();
    }
  },

  openChatWith: (userId) => {
    set({ activeTab: 'messages', activeChatUserId: userId, activePostModalId: null });
  },

  setFeedMode: (mode) => {
    set({ feedMode: mode });
    void get().fetchFeed(true);
  },

  fetchFeed: async (reset = false) => {
    const state = get();
    if (!state.user) return;
    if (!reset && (!state.hasMorePosts || state.loadingFeed)) return;

    const cursor = reset ? 0 : state.feedCursor;
    set({ loadingFeed: true });
    try {
      const data = await apiFetch<{ posts: PostDTO[]; nextCursor: number; hasMore: boolean }>(
        `/api/posts?cursor=${cursor}&limit=4&mode=${state.feedMode}`
      );
      set((prev) => ({
        posts: reset
          ? data.posts
          : [
              ...prev.posts,
              ...data.posts.filter((np) => !prev.posts.some((ep) => ep.id === np.id)),
            ],
        feedCursor: data.nextCursor,
        hasMorePosts: data.hasMore,
        loadingFeed: false,
      }));
    } catch {
      set({ loadingFeed: false });
    }
  },

  fetchReels: async () => {
    if (!get().user) return;
    set({ loadingReels: true });
    try {
      const data = await apiFetch<{ reels: ReelDTO[] }>('/api/reels');
      set({ reels: data.reels, loadingReels: false });
    } catch {
      set({ loadingReels: false });
    }
  },

  fetchStories: async () => {
    if (!get().user) return;
    try {
      const data = await apiFetch<{ groups: StoryGroupDTO[] }>('/api/stories');
      set({ storyGroups: data.groups });
    } catch {
      // ignore
    }
  },

  openStoryViewer: (groupIndex, storyIndex = 0) => {
    set({ activeStoryViewer: { groupIndex, storyIndex } });
  },

  closeStoryViewer: () => {
    set({ activeStoryViewer: null });
    void get().fetchStories();
  },

  markStoryViewedLocal: (storyId) => {
    set((prev) => ({
      storyGroups: prev.storyGroups.map((g) => {
        const stories = g.stories.map((s) => (s.id === storyId ? { ...s, isViewed: true } : s));
        return {
          ...g,
          stories,
          hasUnseen: stories.some((s) => !s.isViewed),
        };
      }),
    }));
  },

  setActivePostModalId: (postId) => set({ activePostModalId: postId }),
  setCreateModalMode: (mode) => set({ createModalMode: mode }),
  setSharePost: (post) => set({ shareTarget: post ? { kind: 'post', item: post } : null }),
  setShareReel: (reel) => set({ shareTarget: reel ? { kind: 'reel', item: reel } : null }),

  prependPost: (post) => {
    set((prev) => ({
      posts: [post, ...prev.posts],
      user: prev.user ? { ...prev.user, postsCount: prev.user.postsCount + 1 } : null,
    }));
  },

  prependReel: (reel) => {
    set((prev) => ({
      reels: [reel, ...prev.reels],
    }));
  },

  toggleLikePost: async (postId, forceLike = false) => {
    const existing = get().posts.find((p) => p.id === postId);
    if (forceLike && existing?.isLiked) return;

    set((prev) => ({
      posts: prev.posts.map((p) => {
        if (p.id !== postId) return p;
        const nextLiked = forceLike ? true : !p.isLiked;
        return {
          ...p,
          isLiked: nextLiked,
          likesCount: Math.max(0, p.likesCount + (nextLiked === p.isLiked ? 0 : nextLiked ? 1 : -1)),
        };
      }),
    }));

    try {
      const res = await apiFetch<{ isLiked: boolean; likesCount: number }>(
        `/api/posts/${postId}/like`,
        { method: 'POST' }
      );
      set((prev) => ({
        posts: prev.posts.map((p) =>
          p.id === postId ? { ...p, isLiked: res.isLiked, likesCount: res.likesCount } : p
        ),
      }));
    } catch {
      // ignore
    }
  },

  toggleSavePost: async (postId) => {
    set((prev) => ({
      posts: prev.posts.map((p) => (p.id === postId ? { ...p, isSaved: !p.isSaved } : p)),
    }));
    try {
      const res = await apiFetch<{ isSaved: boolean; savedPostIds: string[] }>(
        `/api/posts/${postId}/save`,
        { method: 'POST' }
      );
      set((prev) => ({
        posts: prev.posts.map((p) => (p.id === postId ? { ...p, isSaved: res.isSaved } : p)),
        user: prev.user ? { ...prev.user, savedPostIds: res.savedPostIds } : null,
      }));
      get().showToast(res.isSaved ? 'Saqlanganlarga qo‘shildi' : 'Saqlanganlardan olib tashlandi');
    } catch {
      // ignore
    }
  },

  toggleLikeReel: async (reelId, forceLike = false) => {
    const existing = get().reels.find((r) => r.id === reelId);
    if (forceLike && existing?.isLiked) return;

    set((prev) => ({
      reels: prev.reels.map((r) => {
        if (r.id !== reelId) return r;
        const nextLiked = forceLike ? true : !r.isLiked;
        return {
          ...r,
          isLiked: nextLiked,
          likesCount: Math.max(0, r.likesCount + (nextLiked === r.isLiked ? 0 : nextLiked ? 1 : -1)),
        };
      }),
    }));

    try {
      const res = await apiFetch<{ isLiked: boolean; likesCount: number }>(
        `/api/reels/${reelId}/like`,
        { method: 'POST' }
      );
      set((prev) => ({
        reels: prev.reels.map((r) =>
          r.id === reelId ? { ...r, isLiked: res.isLiked, likesCount: res.likesCount } : r
        ),
      }));
    } catch {
      // ignore
    }
  },

  toggleSaveReel: async (reelId) => {
    set((prev) => ({
      reels: prev.reels.map((r) => (r.id === reelId ? { ...r, isSaved: !r.isSaved } : r)),
    }));
    try {
      const res = await apiFetch<{ isSaved: boolean; savedReelIds: string[] }>(
        `/api/reels/${reelId}/save`,
        { method: 'POST' }
      );
      set((prev) => ({
        reels: prev.reels.map((r) => (r.id === reelId ? { ...r, isSaved: res.isSaved } : r)),
        user: prev.user ? { ...prev.user, savedReelIds: res.savedReelIds } : null,
      }));
      get().showToast(res.isSaved ? 'Reel saqlandi' : 'Saqlanganlardan olib tashlandi');
    } catch {
      // ignore
    }
  },

  deleteReel: async (reelId) => {
    try {
      await apiFetch(`/api/reels/${reelId}`, { method: 'DELETE' });
      set((prev) => ({
        reels: prev.reels.filter((r) => r.id !== reelId),
      }));
      get().showToast('Reel o‘chirildi');
    } catch (err) {
      get().showToast(err instanceof Error ? err.message : 'O‘chirishda xatolik');
    }
  },

  addCommentToPost: async (postId, text, parentId = null) => {
    try {
      const res = await apiFetch<{ comment: CommentDTO; commentsCount: number }>(
        `/api/posts/${postId}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ text, parentId }),
        }
      );
      set((prev) => ({
        posts: prev.posts.map((p) => {
          if (p.id !== postId) return p;
          return {
            ...p,
            commentsCount: res.commentsCount,
            previewComments: parentId
              ? p.previewComments
              : [...p.previewComments.slice(-1), res.comment],
          };
        }),
      }));
      return res.comment;
    } catch (err) {
      get().showToast(err instanceof Error ? err.message : 'Izoh yuborishda xatolik');
      return null;
    }
  },

  deletePost: async (postId) => {
    try {
      await apiFetch(`/api/posts/${postId}`, { method: 'DELETE' });
      set((prev) => ({
        posts: prev.posts.filter((p) => p.id !== postId),
        activePostModalId: prev.activePostModalId === postId ? null : prev.activePostModalId,
        user: prev.user
          ? { ...prev.user, postsCount: Math.max(0, prev.user.postsCount - 1) }
          : null,
      }));
      get().showToast('Post o‘chirildi');
    } catch (err) {
      get().showToast(err instanceof Error ? err.message : 'O‘chirishda xatolik');
    }
  },

  updatePostDetails: async (postId, caption, location) => {
    try {
      const res = await apiFetch<{ post: PostDTO }>(`/api/posts/${postId}`, {
        method: 'PATCH',
        body: JSON.stringify({ caption, location }),
      });
      set((prev) => ({
        posts: prev.posts.map((p) => (p.id === postId ? res.post : p)),
      }));
      get().showToast('Post yangilandi');
    } catch (err) {
      get().showToast(err instanceof Error ? err.message : 'Yangilashda xatolik');
    }
  },

  toggleFollow: async (userId) => {
    try {
      const res = await apiFetch<{
        isFollowing: boolean;
        followersCount: number;
        followingIds: string[];
      }>(`/api/users/${userId}/follow`, { method: 'POST' });

      set((prev) => ({
        user: prev.user
          ? {
              ...prev.user,
              followingIds: res.followingIds,
              followingCount:
                (prev.user.followingCount - prev.user.followingIds.length) +
                res.followingIds.length,
            }
          : null,
        posts: prev.posts.map((p) =>
          p.author.id === userId
            ? {
                ...p,
                author: {
                  ...p.author,
                  isFollowing: res.isFollowing,
                  followersCount: res.followersCount,
                },
              }
            : p
        ),
        reels: prev.reels.map((r) =>
          r.author.id === userId
            ? {
                ...r,
                author: {
                  ...r.author,
                  isFollowing: res.isFollowing,
                  followersCount: res.followersCount,
                },
              }
            : r
        ),
      }));
      return { isFollowing: res.isFollowing, followersCount: res.followersCount };
    } catch {
      return null;
    }
  },

  refreshAuthUser: async () => {
    try {
      const data = await apiFetch<{ user: AuthUser }>('/api/auth/me');
      set({ user: data.user });
    } catch {
      // ignore
    }
  },

  showToast: (message) => {
    const id = Date.now();
    set({ toast: { id, message } });
    setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 2800);
  },
}));
