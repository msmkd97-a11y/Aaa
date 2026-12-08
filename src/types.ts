export interface PublicUser {
  id: string;
  username: string;
  fullName: string;
  bio: string;
  website: string;
  avatarUrl: string;
  isVerified: boolean;
  isPrivate: boolean;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  isFollowing?: boolean;
  followsYou?: boolean;
}

export interface AuthUser extends PublicUser {
  email: string;
  followingIds: string[];
  followerIds: string[];
  savedPostIds: string[];
  savedReelIds: string[];
  unreadNotificationsCount: number;
  unreadMessagesCount: number;
}

export interface MediaItem {
  id: string;
  url: string;
  type: 'image' | 'video';
  filter?: string;
  aspectRatio?: '1:1' | '4:5' | '16:9' | '3:4' | '4:3';
}

export interface CommentDTO {
  id: string;
  postId?: string;
  reelId?: string;
  userId: string;
  parentId: string | null;
  text: string;
  likesCount: number;
  isLiked: boolean;
  createdAt: number;
  author: PublicUser;
  replies?: CommentDTO[];
}

export interface PostDTO {
  id: string;
  userId: string;
  media: MediaItem[];
  caption: string;
  location: string;
  category: string;
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
  isSaved: boolean;
  createdAt: number;
  author: PublicUser;
  previewComments: CommentDTO[];
}

export interface ReelDTO {
  id: string;
  userId: string;
  videoUrl: string;
  thumbnailUrl: string;
  caption: string;
  audioName: string;
  category: string;
  viewsCount: number;
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
  isSaved: boolean;
  createdAt: number;
  author: PublicUser;
}

export interface StoryDTO {
  id: string;
  userId: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  filter: string;
  isViewed: boolean;
  viewsCount: number;
  createdAt: number;
  expiresAt: number;
}

export interface StoryGroupDTO {
  user: PublicUser;
  stories: StoryDTO[];
  hasUnseen: boolean;
}

export interface NotificationDTO {
  id: string;
  type: 'like' | 'comment' | 'follow' | 'story_react';
  text: string;
  postId?: string;
  reelId?: string;
  postThumbnail?: string;
  read: boolean;
  createdAt: number;
  actor: PublicUser;
}

export interface DirectMessageDTO {
  id: string;
  senderId: string;
  recipientId: string;
  text: string;
  imageUrl?: string;
  sharedPostId?: string;
  sharedPost?: {
    id: string;
    authorUsername: string;
    authorAvatar: string;
    thumbnailUrl: string;
    caption: string;
  };
  sharedReelId?: string;
  sharedReel?: {
    id: string;
    authorUsername: string;
    authorAvatar: string;
    thumbnailUrl: string;
    caption: string;
    audioName: string;
  };
  isLiked: boolean;
  read: boolean;
  createdAt: number;
}

export interface ConversationThreadDTO {
  participant: PublicUser;
  lastMessage: DirectMessageDTO;
  unreadCount: number;
}
