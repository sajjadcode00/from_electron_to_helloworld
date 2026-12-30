import { useState } from 'react'
import type { StageDefinition } from '../content/schema.ts'
import { BrandLogos } from './BrandLogos.tsx'
import { TactileButton } from './ui/TactileButton.tsx'

interface JourneyMapProps {
  readonly stages: readonly StageDefinition[]
  readonly completedStageIds: readonly string[]
  readonly activeStageId: string | null
  readonly onSelectStage: (order: number) => void
  readonly onOpenCompletionCard: () => void
  readonly onResetProgress: () => void
}

export function JourneyMap({
  stages,
  completedStageIds,
  activeStageId,
  onSelectStage,
  onOpenCompletionCard,
  onResetProgress,
}: JourneyMapProps) {
  const [confirmReset, setConfirmReset] = useState(false)

  const completedCount = stages.filter((s) =>
    completedStageIds.includes(s.id),
  ).length
  const progressPercent = Math.round((completedCount / stages.length) * 100)
  const stage8Completed = completedStageIds.includes('stage-08')
  const allCompleted = completedCount === stages.length

  const resumeStage =
    stages.find((s) => s.id === activeStageId) ??
    stages.find((s) => !completedStageIds.includes(s.id)) ??
    stages[0]

  const ctaLabel =
    completedCount > 0 || activeStageId ? 'ادامهٔ مسیر' : 'شروع از مرحله ۱'

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Editorial Drafting-Paper Hero */}
      <section className="drafting-grid relative overflow-hidden rounded-3xl border border-[#E2DEC9] p-5 shadow-xs sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DEC9]/80 pb-4 sm:pb-5">
          <BrandLogos variant="header" />
          <span
            dir="ltr"
            translate="no"
            className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 sm:text-xs"
          >
            Interactive Engineering Lab · 8 Stages
          </span>
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-center">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl">
              از الکترون تا{' '}
              <span
                dir="ltr"
                translate="no"
                className="font-mono text-emerald-700"
              >
                Hello World
              </span>
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-700 sm:text-base">
              یک سفر تعاملی و ملموس برای دیدن این‌که چطور حرکت الکترون در یک
              مقاومت و دیود نورانی به ترانزیستور، گیت منطقی، حافظه، پردازندهٔ ۸
              بیتی و چاپ{' '}
              <span
                dir="ltr"
                translate="no"
                className="font-mono font-semibold"
              >
                HELLO WORLD
              </span>{' '}
              می‌رسد — پل واقعی مهندسی برق و مهندسی کامپیوتر.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <TactileButton
                onClick={() => onSelectStage(resumeStage.order)}
                className="animate-cta-glow rounded-xl bg-[#0F172A] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
              >
                <span>{ctaLabel}</span>
              </TactileButton>

              {stage8Completed || allCompleted ? (
                <TactileButton
                  onClick={onOpenCompletionCard}
                  className="rounded-xl bg-amber-500 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-xs hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                >
                  <span>دریافت کارت اتمام مأموریت</span>
                </TactileButton>
              ) : null}

              {completedCount > 0 ? (
                confirmReset ? (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs">
                    <span className="font-semibold text-rose-900">
                      پیشرفت پاک شود؟
                    </span>
                    <TactileButton
                      onClick={() => {
                        onResetProgress()
                        setConfirmReset(false)
                      }}
                      className="rounded-lg bg-rose-600 px-2.5 py-1 font-bold text-white hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                    >
                      بله، پاک کن
                    </TactileButton>
                    <TactileButton
                      onClick={() => setConfirmReset(false)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
                    >
                      انصراف
                    </TactileButton>
                  </div>
                ) : (
                  <TactileButton
                    onClick={() => setConfirmReset(true)}
                    className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
                  >
                    بازنشانی پیشرفت
                  </TactileButton>
                )
              ) : null}
            </div>
          </div>

          {/* Oscilloscope Progress Summary Card */}
          <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-5 text-slate-100 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>پیشرفت کلی آزمایشگاه</span>
              <span
                dir="ltr"
                className="font-mono text-sm font-bold text-emerald-400 tabular-nums"
              >
                {completedCount}/{stages.length} ({progressPercent}%)
              </span>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="motion-safe-transition h-full rounded-full bg-gradient-to-l from-emerald-500 to-amber-400 transition-[width] duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="mt-4 text-xs leading-6 text-slate-300">
              هر ۸ مرحله فعال و آمادهٔ کاوش هستند؛ با تکمیل هر آزمایشگاه، مسیر
              مسی مدار تا مرحلهٔ بعد روشن می‌شود.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive PCB / Circuit-Trace Roadmap (All 8 Live Labs) */}
      <section aria-label="نقشهٔ ۸ مرحله‌ای" className="mt-8">
        <h2 className="mb-4 text-lg font-extrabold text-[#0F172A] sm:text-xl">
          نقشهٔ برد مدار چاپی مسیر
        </h2>

        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stages.map((stage, idx) => {
            const isDone = completedStageIds.includes(stage.id)
            const isActive = activeStageId === stage.id
            const prevStageDone =
              idx > 0 && completedStageIds.includes(stages[idx - 1].id)
            const traceLit = isDone || prevStageDone

            return (
              <li key={stage.id} className="relative flex flex-col">
                <div
                  aria-hidden="true"
                  className={`mx-4 h-1 rounded-t-full transition-colors ${
                    isDone
                      ? 'bg-emerald-500'
                      : traceLit
                        ? 'bg-amber-400'
                        : 'bg-[#E2DEC9]'
                  }`}
                />

                <TactileButton
                  rippleColorClass={
                    isDone ? 'bg-emerald-400/25' : 'bg-amber-400/20'
                  }
                  onClick={() => onSelectStage(stage.order)}
                  className={`flex h-full w-full flex-col items-stretch justify-between rounded-2xl border p-4 text-right shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] ${
                    isDone
                      ? 'border-emerald-400 bg-white shadow-emerald-100 hover:border-emerald-500'
                      : isActive
                        ? 'border-[#0F172A] bg-white ring-2 ring-amber-400/40'
                        : traceLit
                          ? 'border-amber-400 bg-white hover:border-[#0F172A]'
                          : 'border-[#CBD5E1] bg-white hover:border-[#0F172A]'
                  }`}
                >
                  <div className="w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        dir="ltr"
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-bold tabular-nums ${
                          isDone
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : traceLit
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-[#0F172A] text-amber-300'
                        }`}
                      >
                        {isDone ? '✓' : String(stage.order).padStart(2, '0')}
                      </span>

                      {isDone ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          {stage.badgeTitleFa}
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          آمادهٔ آزمایش
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 text-base font-bold text-[#0F172A]">
                      {stage.titleFa}
                    </h3>
                    <p
                      dir="ltr"
                      translate="no"
                      className="mt-1 font-mono text-[11px] text-slate-500"
                    >
                      {stage.subtitleEn}
                    </p>
                  </div>

                  <div className="mt-4 flex w-full items-center justify-between border-t border-slate-100 pt-2.5 text-xs font-semibold text-slate-700">
                    <span>نشان: {stage.badgeTitleFa}</span>
                    <span className="text-[#0F172A]">ورود به آزمایشگاه</span>
                  </div>
                </TactileButton>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
