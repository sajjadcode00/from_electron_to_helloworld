import { useState, type ButtonHTMLAttributes, type MouseEvent } from 'react'
import { playClick } from '../../state/sound.ts'

interface RipplePoint {
  readonly id: number
  readonly x: number
  readonly y: number
}

interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly silent?: boolean
  readonly rippleColorClass?: string
}

export function TactileButton({
  silent = false,
  rippleColorClass = 'bg-sky-400/20',
  className = '',
  onClick,
  children,
  type = 'button',
  ...rest
}: TactileButtonProps) {
  const [ripple, setRipple] = useState<RipplePoint | null>(null)

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (!silent) {
      playClick()
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const x =
      event.clientX > 0 ? event.clientX - rect.left : rect.width / 2
    const y =
      event.clientY > 0 ? event.clientY - rect.top : rect.height / 2
    setRipple({ id: Date.now(), x, y })
    onClick?.(event)
  }

  return (
    <button
      type={type}
      onClick={handleClick}
      className={`tactile-press relative overflow-hidden select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629B] ${className}`}
      {...rest}
    >
      {ripple ? (
        <span
          key={ripple.id}
          aria-hidden="true"
          onAnimationEnd={() => setRipple(null)}
          style={{ left: ripple.x, top: ripple.y }}
          className={`animate-ripple-halo pointer-events-none absolute h-8 w-8 rounded-full ${rippleColorClass}`}
        />
      ) : null}
      <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
        {children}
      </span>
    </button>
  )
}
