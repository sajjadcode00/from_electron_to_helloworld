import { useState } from 'react'
import type { StageDefinition } from '../content/schema.ts'
import { formatDurationMmSs } from '../engine/scoring.ts'
import type { StageCompletionRecord } from '../state/progress.ts'
import { BrandLogos } from './BrandLogos.tsx'
import { TactileButton } from './ui/TactileButton.tsx'

interface JourneyMapProps {
  readonly stages: readonly StageDefinition[]
  readonly completedStageIds: readonly string[]
  readonly stageRecords: Readonly<Record<string, StageCompletionRecord>>
  readonly activeStageId: string | null
  readonly totalScore: number
  readonly totalTimeSeconds: number
  readonly isGuest: boolean
  readonly onSelectStage: (order: number) => void
  readonly onLockedStageClick: (order: number) => void
  readonly onOpenCompletionCard: () => void
  readonly onOpenLeaderboard: () => void
  readonly onResetProgress: () => void
}

export function JourneyMap({
  stages,
  completedStageIds,
  stageRecords,
  activeStageId,
  totalScore,
  totalTimeSeconds,
  isGuest,
  onSelectStage,
  onLockedStageClick,
  onOpenCompletionCard,
  onOpenLeaderboard,
  onResetProgress,
}: JourneyMapProps) {
  const [confirmReset, setConfirmReset] = useState(false)

  const completedCount = stages.filter((s) =>
    completedStageIds.includes(s.id),
  ).length
  const progressPercent = Math.round((completedCount / stages.length) * 100)
  const stage8Completed = completedStageIds.includes('stage-08')
  const allCompleted = completedCount === stages.length
  const missingStages = stages.filter(
    (s) => !completedStageIds.includes(s.id),
  )

  const resumeStage = isGuest
    ? stages[0]
    : (stages.find((s) => s.id === activeStageId) ??
      stages.find((s) => !completedStageIds.includes(s.id)) ??
      stages[0])

  const ctaLabel = isGuest
    ? 'شروع مرحلهٔ ۱ (حالت مهمان)'
    : completedCount > 0 || activeStageId
      ? 'ادامهٔ مسیر'
      : 'شروع از مرحلهٔ ۱'

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Editorial Engineering Hero */}
      <section className="ieee-hero-grid rounded-2xl border border-slate-200 p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <BrandLogos variant="header" />
          <span
            dir="ltr"
            translate="no"
            className="font-mono text-xs font-medium text-slate-500"
          >
            IEEE Student Branch · Interactive Lab
          </span>
        </div>

        <div className="mt-7 grid gap-8 lg:grid-cols-[1.55fr_1fr] lg:items-center">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#0B1220] sm:text-4xl">
              از الکترون تا{' '}
              <span
                dir="ltr"
                translate="no"
                className="font-mono text-[#00629B]"
              >
                Hello World
              </span>
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-[1.75] text-slate-600 sm:text-base">
              سفر مهندسی هشت‌مرحله‌ای از مدار و ترانزیستور تا پردازندهٔ ۸ بیتی و
              اجرای برنامهٔ اسمبلی.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <TactileButton
                onClick={() => onSelectStage(resumeStage.order)}
                className="min-h-11 rounded-lg bg-[#00629B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#004E7C]"
              >
                <span>{ctaLabel}</span>
              </TactileButton>

              <TactileButton
                onClick={onOpenLeaderboard}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB]"
              >
                <span>منوی امتیازات</span>
              </TactileButton>

              {allCompleted ? (
                <TactileButton
                  onClick={onOpenCompletionCard}
                  className="min-h-11 rounded-lg border border-emerald-600 bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <span>دریافت کارت پایان مأموریت (PNG)</span>
                </TactileButton>
              ) : stage8Completed ? (
                <TactileButton
                  onClick={onOpenCompletionCard}
                  className="min-h-11 rounded-lg border border-emerald-600 bg-white px-4 py-2.5 text-xs font-bold text-[#047857] hover:bg-[#ECFDF5]"
                >
                  <span>پیش‌نمایش کارت فعلی ({completedCount}/{stages.length})</span>
                </TactileButton>
              ) : null}

              {completedCount > 0 ? (
                confirmReset ? (
                  <div className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs">
                    <span className="font-semibold text-red-900">
                      پیشرفت پاک شود؟
                    </span>
                    <TactileButton
                      onClick={() => {
                        onResetProgress()
                        setConfirmReset(false)
                      }}
                      className="rounded-md bg-red-600 px-2.5 py-1 font-bold text-white hover:bg-red-700"
                    >
                      تأیید حذف
                    </TactileButton>
                    <TactileButton
                      onClick={() => setConfirmReset(false)}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                    >
                      انصراف
                    </TactileButton>
                  </div>
                ) : (
                  <TactileButton
                    onClick={() => setConfirmReset(true)}
                    className="min-h-11 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:border-slate-300 hover:text-[#0B1220]"
                  >
                    بازنشانی پیشرفت
                  </TactileButton>
                )
              ) : null}
            </div>
          </div>

          {/* Crisp Telemetry Summary Card */}
          <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-5 text-slate-100">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>پیشرفت کلی</span>
              <span
                dir="ltr"
                className="font-mono text-sm font-bold text-[#38BDF8] tabular-nums"
              >
                {completedCount}/{stages.length} ({progressPercent}%)
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="motion-safe-transition h-full rounded-full bg-[#10B981] transition-[width] duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800 pt-4 text-xs">
              <div>
                <div className="text-[11px] text-slate-400">امتیاز کل</div>
                <div
                  dir="ltr"
                  className="mt-0.5 font-mono text-base font-bold text-white tabular-nums"
                >
                  {totalScore}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">زمان ثبت‌شده</div>
                <div
                  dir="ltr"
                  className="mt-0.5 font-mono text-base font-bold text-[#38BDF8] tabular-nums"
                >
                  {formatDurationMmSs(totalTimeSeconds)}
                </div>
              </div>
            </div>

            {isGuest ? (
              <p className="mt-3 border-t border-slate-800 pt-3 text-xs leading-6 text-amber-300">
                حالت مهمان فعال است؛ مراحل ۲ تا ۸ با ورود جیمیل باز می‌شوند.
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* 8/8 Mission Complete Card vs Stage-8-Only Partial Progress Notice */}
      {allCompleted ? (
        <section
          aria-label="وضعیت تکمیل کامل مأموریت"
          className="mt-6 rounded-2xl border border-emerald-300 bg-white p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#ECFDF5] px-2.5 py-1 text-xs font-extrabold text-[#047857]">
                <span aria-hidden="true">✓</span>
                <span>مأموریت کامل شد — ۸ از ۸</span>
              </span>
              <p className="text-sm font-bold text-[#0B1220]">
                تبریک! هر هشت مرحله از الکترون تا{' '}
                <span dir="ltr" translate="no" className="font-mono text-[#00629B]">
                  Hello World
                </span>{' '}
                با موفقیت تکمیل شد. برای بهبود رکورد یا گلفِ کد می‌توانید هر
                مرحله را دوباره باز کنید.
              </p>
              <div
                dir="ltr"
                className="font-mono text-xs font-bold text-slate-600 tabular-nums"
              >
                Total Score: {totalScore} pts · Total Time:{' '}
                {formatDurationMmSs(totalTimeSeconds)}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <TactileButton
                onClick={onOpenCompletionCard}
                className="min-h-11 rounded-lg bg-[#00629B] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#004E7C]"
              >
                دریافت کارت پایان مأموریت (PNG)
              </TactileButton>
              <TactileButton
                onClick={onOpenLeaderboard}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB]"
              >
                مشاهده رتبه در جدول امتیازات
              </TactileButton>
            </div>
          </div>
        </section>
      ) : stage8Completed && missingStages.length > 0 ? (
        <section
          aria-label="مراحل باقی‌مانده برای اتمام ۸ از ۸"
          className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-amber-950 sm:text-sm">
              مرحلهٔ ۸ انجام شد ({completedCount} از {stages.length}). برای ثبت
              تکمیل کامل مأموریت (۸ از ۸)، این مراحل باقی مانده‌اند:
            </p>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {missingStages.map((s) => (
              <TactileButton
                key={s.id}
                onClick={() => onSelectStage(s.order)}
                className="min-h-9 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-[#0B1220] hover:border-[#00629B] hover:text-[#00629B]"
              >
                مرحلهٔ {s.order}: {s.titleFa}
              </TactileButton>
            ))}
          </div>
        </section>
      ) : null}

      {/* Uncluttered 8-Node Schematic Roadmap */}
      <section aria-label="نقشهٔ ۸ مرحله‌ای" className="mt-8">
        <h2 className="mb-4 text-lg font-extrabold text-[#0B1220] sm:text-xl">
          نقشهٔ مدار مسیر
        </h2>

        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stages.map((stage, idx) => {
            const isDone = completedStageIds.includes(stage.id)
            const isLocked = isGuest && stage.order > 1
            const isActive = activeStageId === stage.id
            const prevStageDone =
              idx > 0 && completedStageIds.includes(stages[idx - 1].id)
            const traceLit = isDone || (prevStageDone && !isLocked)
            const stageRecord = stageRecords[stage.id]

            return (
              <li key={stage.id} className="relative flex flex-col">
                {/* Clean 1.5px schematic connector trace */}
                <div
                  aria-hidden="true"
                  className="mx-5 flex items-center gap-1.5"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isLocked
                        ? 'bg-slate-300'
                        : isDone
                          ? 'bg-[#10B981]'
                          : traceLit
                            ? 'bg-[#00629B]'
                            : 'bg-slate-300'
                    }`}
                  />
                  <span
                    className={`h-[1.5px] flex-1 ${
                      isLocked
                        ? 'bg-slate-200'
                        : isDone
                          ? 'bg-[#10B981]'
                          : traceLit
                            ? 'bg-[#00629B]'
                            : 'bg-slate-300'
                    }`}
                  />
                </div>

                <TactileButton
                  onClick={() => {
                    if (isLocked) {
                      onLockedStageClick(stage.order)
                    } else {
                      onSelectStage(stage.order)
                    }
                  }}
                  className={`mt-1 flex h-full w-full flex-col items-stretch justify-between rounded-2xl border p-4 text-right ${
                    isLocked
                      ? 'border-slate-200 bg-slate-50/80 text-slate-600 hover:border-[#00629B]/50 hover:bg-white'
                      : isDone
                        ? 'border-emerald-300 bg-white hover:border-emerald-500'
                        : isActive
                          ? 'border-[#00629B] bg-white ring-1 ring-[#00629B]'
                          : 'border-slate-200 bg-white hover:border-[#00629B]'
                  }`}
                >
                  <div className="w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        dir="ltr"
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-bold tabular-nums ${
                          isLocked
                            ? 'bg-slate-200 text-slate-500'
                            : isDone
                              ? 'bg-[#ECFDF5] text-[#047857]'
                              : traceLit
                                ? 'bg-[#00629B] text-white'
                                : 'bg-slate-100 text-[#0B1220]'
                        }`}
                      >
                        {isLocked
                          ? '🔒'
                          : isDone
                            ? '✓'
                            : String(stage.order).padStart(2, '0')}
                      </span>

                      {isLocked ? (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          ورود با جیمیل
                        </span>
                      ) : isDone ? (
                        <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#047857]">
                          {stage.badgeTitleFa}
                        </span>
                      ) : (
                        <span className="rounded-md bg-[#EEF6FB] px-2 py-0.5 text-[11px] font-semibold text-[#00629B]">
                          آمادهٔ آزمایش
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 text-base font-bold text-[#0B1220]">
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

                  <div className="mt-4 flex w-full items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                    {stageRecord ? (
                      <span
                        dir="ltr"
                        className="font-mono font-semibold text-[#047857] tabular-nums"
                      >
                        +{stageRecord.score} pts ·{' '}
                        {formatDurationMmSs(stageRecord.elapsedSeconds)}
                      </span>
                    ) : (
                      <span className="text-slate-500">
                        نشان: {stage.badgeTitleFa}
                      </span>
                    )}
                    <span className="font-semibold text-[#00629B]">
                      {isLocked ? 'باز کردن' : 'شروع'}
                    </span>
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
