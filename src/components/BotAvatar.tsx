import { useState } from 'react';

interface BotAvatarProps {
  src: string;
  name: string;
  accentColor: string;
  size?: 'sm' | 'md' | 'lg';
}

export function BotAvatar({ src, name, accentColor, size = 'md' }: BotAvatarProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-7 h-7 text-[11px]'
      : size === 'lg'
        ? 'w-11 h-11 text-sm'
        : 'w-9 h-9 text-xs';

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'AI';

  if (!src || failed) {
    return (
      <div
        className={`${dims} rounded-lg shrink-0 flex items-center justify-center font-display font-semibold text-white select-none`}
        style={{ backgroundColor: accentColor || '#2563EB' }}
        aria-label={`${name} avatar`}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} emblem`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dims} rounded-lg shrink-0 object-cover border border-slate-200 bg-slate-100`}
    />
  );
}
