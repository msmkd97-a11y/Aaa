import { useState } from 'react';
import { BadgeCheck } from 'lucide-react';

interface AvatarProps {
  src: string;
  alt: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  storyState?: 'none' | 'unseen' | 'seen';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-xs',
  lg: 'w-14 h-14 text-base',
  xl: 'w-24 h-24 md:w-32 md:h-32 text-2xl',
};

export function Avatar({
  src,
  alt,
  size = 'md',
  storyState = 'none',
  className = '',
}: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = alt
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const inner = (
    <div
      className={`${SIZE_MAP[size]} rounded-full overflow-hidden bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center font-semibold text-zinc-600 dark:text-zinc-300 shrink-0 select-none ${
        storyState !== 'none' ? 'ring-2 ring-white dark:ring-zinc-950' : 'border border-zinc-200/80 dark:border-zinc-800'
      }`}
    >
      {!failed && src ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials || 'KD'}</span>
      )}
    </div>
  );

  if (storyState === 'none') {
    return <div className={`inline-flex shrink-0 ${className}`}>{inner}</div>;
  }

  return (
    <div
      className={`inline-flex p-[2.5px] rounded-full shrink-0 ${
        storyState === 'unseen'
          ? 'story-ring-unseen'
          : 'bg-zinc-300 dark:bg-zinc-700'
      } ${className}`}
    >
      {inner}
    </div>
  );
}

export function VerifiedBadge({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <BadgeCheck
      className={`${className} text-sky-500 fill-sky-500/15 inline-block shrink-0`}
      aria-label="Tasdiqlangan akkaunt"
    />
  );
}
