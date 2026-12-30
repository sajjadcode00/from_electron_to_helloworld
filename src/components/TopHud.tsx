import { BrandLogos } from './BrandLogos.tsx'
import { TactileButton } from './ui/TactileButton.tsx'

interface TopHudProps {
  readonly completedCount: number
  readonly totalStages: number
  readonly soundEnabled: boolean
  readonly inStageView: boolean
  readonly onToggleSound: () => void
  readonly onGoHome: () => void
}

export function TopHud({
  completedCount,
  totalStages,
  soundEnabled,
  inStageView,
  onToggleSound,
  onGoHome,
}: TopHudProps) {
  const progressPct = Math.round((completedCount / totalStages) * 100)

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2DEC9] bg-[#F7F5EE]/95 backdrop-blur-xs">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          {inStageView ? (
            <TactileButton
              onClick={onGoHome}
              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-bold text-[#0F172A] shadow-2xs hover:bg-[#ECE8D9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
            >
              <span>نقشهٔ مسیر</span>
            </TactileButton>
          ) : (
            <BrandLogos variant="header" compact />
          )}

          <div className="hidden text-xs font-bold text-[#0F172A] sm:block">
            از الکترون تا{' '}
            <span dir="ltr" translate="no" className="font-mono text-emerald-700">
              Hello World
            </span>
          </div>
        </div>

        {/* Live PCB Progress Ribbon & Sound Toggle */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-[#E2DEC9] bg-white px-3 py-1.5 shadow-2xs">
            <span className="text-[11px] font-semibold text-slate-600">
              پیشرفت
            </span>
            <div
              aria-label={`پیشرفت کلی: ${completedCount} از ${totalStages}`}
              className="h-2 w-20 overflow-hidden rounded-full bg-slate-200 sm:w-28"
            >
              <div
                className="motion-safe-transition h-full rounded-full bg-gradient-to-l from-emerald-500 to-amber-500 transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              dir="ltr"
              className="font-mono text-xs font-bold text-[#0F172A] tabular-nums"
            >
              {completedCount}/{totalStages}
            </span>
          </div>

          <div
            className="hidden items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 sm:inline-flex"
            aria-label={`تعداد نشان‌های کسب‌شده: ${completedCount}`}
          >
            <span aria-hidden="true">★</span>
            <span dir="ltr" className="font-mono tabular-nums">
              {completedCount}
            </span>
            <span>نشان</span>
          </div>

          <TactileButton
            silent
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'قطع صدای آزمایشگاه' : 'روشن کردن صدای آزمایشگاه'}
            aria-pressed={soundEnabled}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] ${
              soundEnabled
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-[#CBD5E1] bg-white text-slate-500 hover:bg-slate-50'
            }`}
          >
            {soundEnabled ? (
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            )}
          </TactileButton>
        </div>
      </div>
    </header>
  )
}
