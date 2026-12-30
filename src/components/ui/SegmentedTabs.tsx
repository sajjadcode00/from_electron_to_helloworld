import type { ReactNode } from 'react'
import { playClick } from '../../state/sound.ts'

export interface SegmentedTabItem<T extends string> {
  readonly id: T
  readonly label: ReactNode
}

interface SegmentedTabsProps<T extends string> {
  readonly items: readonly SegmentedTabItem<T>[]
  readonly value: T
  readonly onChange: (next: T) => void
  readonly ariaLabel: string
  readonly pillClassName?: string
}

/**
 * RTL-aware segmented control with a crisp CSS-transform sliding pill indicator
 * (zero layout reads during render).
 */
export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  pillClassName = 'bg-[#00629B]',
}: SegmentedTabsProps<T>) {
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === value),
  )
  const count = items.length

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      className="relative grid rounded-lg border border-slate-700 bg-[#0B1220] p-1"
    >
      <div
        aria-hidden="true"
        style={{
          width: `calc((100% - 8px) / ${count})`,
          transform: `translateX(${-activeIndex * 100}%)`,
        }}
        className={`motion-safe-transition pointer-events-none absolute top-1 right-1 bottom-1 rounded-md transition-transform duration-150 ease-out ${pillClassName}`}
      />
      {items.map((item) => {
        const selected = item.id === value
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => {
              if (!selected) {
                playClick()
                onChange(item.id)
              }
            }}
            className={`relative z-10 min-h-9 rounded-md px-2.5 py-1.5 text-center text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] sm:px-3 ${
              selected ? 'text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
