import { useState } from 'react'

interface UserAvatarProps {
  readonly src?: string | null
  readonly name: string
  readonly size?: 'sm' | 'md' | 'lg'
}

function getInitials(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return 'U'
  const parts = trimmed.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase()
  }
  return trimmed.slice(0, 2).toUpperCase()
}

export function UserAvatar({ src, name, size = 'sm' }: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const sizeClass =
    size === 'lg'
      ? 'h-14 w-14 text-base'
      : size === 'md'
        ? 'h-10 w-10 text-xs'
        : 'h-6 w-6 text-[10px]'

  const showImg = Boolean(src && src !== failedSrc)

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-[#EEF6FB] font-bold text-[#00629B] ${sizeClass}`}
    >
      {showImg && src ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{getInitials(name)}</span>
      )}
    </span>
  )
}
