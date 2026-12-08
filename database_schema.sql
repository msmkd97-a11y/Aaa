-- Kadr (Instagram Clone) Relational Database Schema
-- Boshlang'ich ma'lumotlarda asosiy foydalanuvchining followers_count qiymati 1200000 (1,2M)

CREATE TABLE users (
  id VARCHAR(64) PRIMARY KEY,
  username VARCHAR(24) UNIQUE NOT NULL,
  full_name VARCHAR(50) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  avatar_url TEXT NOT NULL,
  bio VARCHAR(180) DEFAULT '',
  website VARCHAR(120) DEFAULT '',
  is_verified BOOLEAN DEFAULT FALSE,
  is_private BOOLEAN DEFAULT FALSE,
  followers_count BIGINT DEFAULT 0, -- Asosiy foydalanuvchi: 1200000 (1,2M)
  following_count INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE posts (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  media_urls JSONB NOT NULL,
  caption TEXT DEFAULT '',
  location VARCHAR(120) DEFAULT '',
  category VARCHAR(48) DEFAULT 'Barchasi',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE reels (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  video_url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  caption TEXT DEFAULT '',
  audio_name VARCHAR(120) DEFAULT 'Asl audio',
  views_count BIGINT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE likes (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id VARCHAR(64) REFERENCES posts(id) ON DELETE CASCADE,
  reel_id VARCHAR(64) REFERENCES reels(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT likes_target_check CHECK (
    (post_id IS NOT NULL AND reel_id IS NULL) OR
    (post_id IS NULL AND reel_id IS NOT NULL)
  )
);

CREATE TABLE comments (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id VARCHAR(64) REFERENCES posts(id) ON DELETE CASCADE,
  reel_id VARCHAR(64) REFERENCES reels(id) ON DELETE CASCADE,
  parent_id VARCHAR(64) REFERENCES comments(id) ON DELETE CASCADE,
  text VARCHAR(500) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE stories (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  media_url TEXT NOT NULL,
  media_type VARCHAR(16) DEFAULT 'image',
  caption VARCHAR(200) DEFAULT '',
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE follows (
  follower_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (follower_id, following_id)
);

CREATE TABLE messages (
  id VARCHAR(64) PRIMARY KEY,
  sender_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT DEFAULT '',
  image_url TEXT,
  post_id VARCHAR(64) REFERENCES posts(id) ON DELETE SET NULL,
  reel_id VARCHAR(64) REFERENCES reels(id) ON DELETE SET NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
