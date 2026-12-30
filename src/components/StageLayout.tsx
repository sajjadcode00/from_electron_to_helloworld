import { useState, type ReactNode } from 'react'
import type { StageDefinition } from '../content/schema.ts'
import { formatDurationMmSs } from '../engine/scoring.ts'
import type { StageCompletionRecord } from '../state/progress.ts'
import { CelebrationBurst } from './ui/CelebrationBurst.tsx'
import { TactileButton } from './ui/TactileButton.tsx'

export interface StageMissionItem {
  readonly id: string
  readonly labelFa: string
  readonly done: boolean
}

interface StageLayoutProps {
  readonly stage: StageDefinition
  readonly totalStages: number
  readonly isCompleted: boolean
  readonly isGuest: boolean
  readonly timerSlot: ReactNode
  readonly stageScoreRecord?: StageCompletionRecord
  readonly completedCount?: number
  readonly totalScore?: number
  readonly totalTimeSeconds?: number
  readonly missingStageOrders?: readonly number[]
  readonly missions: readonly StageMissionItem[]
  readonly onBackToMap: () => void
  readonly onNavigateStage: (order: number) => void
  readonly onLockedNextClick: (nextOrder: number) => void
  readonly onHintsRevealedChange: (count: number) => void
  readonly onOpenCompletionCard?: () => void
  readonly onOpenLeaderboard?: () => void
  readonly children: ReactNode
}

const NEXT_STAGE_TEASERS: Readonly<Record<number, string>> = {
  1: 'هنوز داری با دست کلید می‌زنی… تو مرحلهٔ بعدی یاد می‌گیری چطور خودِ برق، برق رو خاموش و روشن کنه!',
  2: 'این فقط یک ترانزیستور بود؛ توی مرحلهٔ ۳ باهاش مغزِ منطقی کامپیوتر رو می‌سازی!',
  3: 'حالا که گیت‌ها رو بلدی، وقتشه به مدار یاد بدی ریاضی حل کنه!',
  4: 'مدار جمع زد، ولی هیچ‌چی یادش نمی‌مونه! مرحلهٔ بعدی بهش حافظه می‌دیم.',
  5: 'حالا که حافظه داریم، وقتشه یه ماشین‌حساب هوشمند بسازیم که هم جمع و تفریق کنه هم منطق بفهمه — یعنی مغز ریاضی پردازنده!',
  6: 'واحد محاسبه و حافظه آماده‌ان؛ تو مرحلهٔ بعدی همه رو به هم سیم‌کشی می‌کنیم تا اولین پردازندهٔ واقعیمون روشن بشه!',
  7: 'پردازنده جون گرفت و دستور خوند! تو مرحلهٔ آخر، اولین حلقهٔ واقعی رو می‌نویسی تا روی سخت‌افزار خودت HELLO WORLD چاپ بشه!',
}

export function StageLayout({
  stage,
  totalStages,
  isCompleted,
  isGuest,
  timerSlot,
  stageScoreRecord,
  completedCount,
  totalScore,
  totalTimeSeconds,
  missingStageOrders = [],
  missions,
  onBackToMap,
  onNavigateStage,
  onLockedNextClick,
  onHintsRevealedChange,
  onOpenCompletionCard,
  onOpenLeaderboard,
  children,
}: StageLayoutProps) {
  const [revealedHints, setRevealedHints] = useState(0)
  const [glossaryOpen, setGlossaryOpen] = useState(false)

  const hasPrev = stage.order > 1
  const hasNext = stage.order < totalStages
  const nextLockedForGuest = isGuest && hasNext && stage.order + 1 > 1
  const showSimplifiedBadge = stage.order <= 2
  const doneMissions = missions.filter((m) => m.done).length
  const missionPct =
    missions.length > 0
      ? Math.round((doneMissions / missions.length) * 100)
      : 0

  const nextTeaser = NEXT_STAGE_TEASERS[stage.order]

  const handleNextClick = () => {
    if (!hasNext) return
    const nextOrder = stage.order + 1
    if (nextLockedForGuest) {
      onLockedNextClick(nextOrder)
    } else {
      onNavigateStage(nextOrder)
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Breadcrumb Bar: Roadmap button + Stage Indicator + Isolated Timer */}
      <nav
        aria-label="مسیر فعلی مرحله"
        className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3"
      >
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <TactileButton
            onClick={onBackToMap}
            className="min-h-10 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB]"
          >
            نقشهٔ مسیر
          </TactileButton>
          <span aria-hidden="true" className="text-slate-300">
            /
          </span>
          <span className="font-semibold text-[#0B1220]">
            مرحلهٔ{' '}
            <span dir="ltr" className="font-mono tabular-nums">
              {stage.order}
            </span>{' '}
            از{' '}
            <span dir="ltr" className="font-mono tabular-nums">
              {totalStages}
            </span>
          </span>
          {isCompleted ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#047857]">
              <span aria-hidden="true">✓</span>
              <span>تکمیل شده</span>
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2 text-xs">
          {timerSlot}
          {stageScoreRecord ? (
            <span className="rounded-lg border border-[#00629B]/25 bg-[#EEF6FB] px-2.5 py-1.5 font-semibold text-[#00629B]">
              امتیاز:{' '}
              <span dir="ltr" className="font-mono font-bold tabular-nums">
                +{stageScoreRecord.score}
              </span>
            </span>
          ) : null}
        </div>
      </nav>

      {/* Editorial Stage Overview & Calm Mini-Missions */}
      <header className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p
              dir="ltr"
              className="font-mono text-xs font-medium text-slate-500"
              translate="no"
            >
              Stage {String(stage.order).padStart(2, '0')} · {stage.subtitleEn}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-[#0B1220] sm:text-3xl">
              {stage.titleFa}
            </h1>
          </div>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
            نشان: {stage.badgeTitleFa}
          </span>
        </div>

        <p className="mt-4 max-w-4xl text-sm leading-[1.8] text-slate-600 sm:text-base">
          {stage.storyIntroFa}
        </p>

        {/* Clean border-s-2 Goal Callout */}
        <div className="mt-5 border-s-2 border-[#00629B] bg-[#EEF6FB]/70 px-4 py-3 text-sm leading-[1.7] text-[#0B1220]">
          <span className="font-bold text-[#00629B]">هدف آزمایشگاه: </span>
          <span>{stage.goalFa}</span>
        </div>

        {/* Scannable Mini-Mission Checklist */}
        {missions.length > 0 ? (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>مأموریت‌های مرحله</span>
              <span
                dir="ltr"
                className="font-mono font-bold text-[#00629B] tabular-nums"
              >
                {doneMissions}/{missions.length} ({missionPct}%)
              </span>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {missions.map((mission) => (
                <li
                  key={mission.id}
                  className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    mission.done
                      ? 'animate-value-pop border-emerald-200 bg-[#ECFDF5] text-[#047857]'
                      : 'border-slate-200 bg-slate-50/60 text-slate-700'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                      mission.done
                        ? 'bg-[#10B981] text-white'
                        : 'border border-slate-300 bg-white text-slate-400'
                    }`}
                  >
                    {mission.done ? '✓' : ''}
                  </span>
                  <span>{mission.labelFa}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </header>

      {/* Restrained IEEE Blueprint Completion Card */}
      {isCompleted ? (
        <section
          role="status"
          aria-live="polite"
          className="relative mb-6 overflow-hidden rounded-2xl border border-emerald-300 bg-white p-5 sm:p-6"
        >
          <CelebrationBurst active={isCompleted} />

          <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-[#ECFDF5] px-2.5 py-1 text-xs font-bold text-[#047857]">
                  <span aria-hidden="true">✓</span>
                  <span>نشان کسب شد: «{stage.badgeTitleFa}»</span>
                </span>
                {stageScoreRecord ? (
                  <span
                    dir="ltr"
                    className="rounded-md bg-[#EEF6FB] px-2.5 py-1 font-mono text-xs font-bold text-[#00629B] tabular-nums"
                  >
                    +{stageScoreRecord.score} pts ·{' '}
                    {formatDurationMmSs(stageScoreRecord.elapsedSeconds)}
                  </span>
                ) : null}
              </div>
              <p className="text-sm font-bold text-[#0B1220] sm:text-base">
                {stage.completionNoteFa}
              </p>
              {nextTeaser ? (
                <p className="text-xs leading-[1.7] text-slate-600 sm:text-sm">
                  {nextTeaser}
                </p>
              ) : null}
            </div>

            {hasNext ? (
              <TactileButton
                onClick={handleNextClick}
                className="min-h-11 shrink-0 rounded-lg bg-[#00629B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#004E7C]"
              >
                <span>
                  {nextLockedForGuest
                    ? 'ورود با جیمیل برای مرحلهٔ بعد ←'
                    : 'بریم مرحلهٔ بعد ←'}
                </span>
              </TactileButton>
            ) : missingStageOrders.length === 0 ? (
              <div className="flex flex-wrap items-center gap-2.5">
                {onOpenCompletionCard ? (
                  <TactileButton
                    onClick={onOpenCompletionCard}
                    className="min-h-11 rounded-lg bg-[#00629B] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#004E7C]"
                  >
                    دریافت کارت پایان مأموریت (PNG)
                  </TactileButton>
                ) : null}
                {onOpenLeaderboard ? (
                  <TactileButton
                    onClick={onOpenLeaderboard}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB]"
                  >
                    مشاهده رتبه در جدول امتیازات
                  </TactileButton>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {onOpenCompletionCard ? (
                  <TactileButton
                    onClick={onOpenCompletionCard}
                    className="min-h-10 rounded-lg border border-emerald-600 bg-white px-3.5 py-2 text-xs font-bold text-[#047857] hover:bg-[#ECFDF5]"
                  >
                    پیش‌نمایش کارت فعلی (PNG)
                  </TactileButton>
                ) : null}
              </div>
            )}
          </div>

          {!hasNext && missingStageOrders.length === 0 ? (
            <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-[#ECFDF5]/80 px-4 py-3 text-xs">
              <span className="font-extrabold text-[#047857]">
                مأموریت کامل شد — ۸ از ۸ مرحله
              </span>
              <span
                dir="ltr"
                className="font-mono font-bold text-[#0B1220] tabular-nums"
              >
                {totalScore ?? 0} pts ·{' '}
                {formatDurationMmSs(totalTimeSeconds ?? 0)}
              </span>
            </div>
          ) : null}

          {!hasNext && missingStageOrders.length > 0 ? (
            <div className="relative z-10 mt-4 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold">
                  مرحلهٔ ۸ انجام شد ({completedCount ?? totalStages - missingStageOrders.length} از {totalStages} مرحله). برای تکمیل مأموریت ۸/۸ این مراحل باقی مانده‌اند:
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {missingStageOrders.map((order) => (
                  <TactileButton
                    key={order}
                    onClick={() => onNavigateStage(order)}
                    className="min-h-8 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0B1220] hover:border-[#00629B] hover:text-[#00629B]"
                  >
                    مرحلهٔ {order}
                  </TactileButton>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Main Dark Technical Workbench */}
      <div className="mb-8">{children}</div>

      {/* Editorial Insight + Minimal Accordions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#0B1220]">
              نکتهٔ برق و کامپیوتر
            </h2>
            {showSimplifiedBadge ? (
              <span className="rounded-md bg-[#EEF6FB] px-2.5 py-0.5 text-xs font-medium text-[#00629B]">
                مدل ساده‌شدهٔ آموزشی
              </span>
            ) : null}
          </div>
          <p className="mt-3 border-s-2 border-[#00629B] ps-3.5 text-sm leading-[1.8] text-slate-600">
            {stage.eeInsightFa}
          </p>
          {stage.furtherReadingFa ? (
            <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-6 text-slate-500">
              {stage.furtherReadingFa}
            </p>
          ) : null}
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0B1220]">
                راهنماهای مرحله‌ای
              </h2>
              {revealedHints < stage.hintsFa.length ? (
                <TactileButton
                  onClick={() => {
                    const nextCount = Math.min(
                      revealedHints + 1,
                      stage.hintsFa.length,
                    )
                    setRevealedHints(nextCount)
                    onHintsRevealedChange(nextCount)
                  }}
                  className="min-h-9 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB]"
                >
                  <span>
                    نمایش راهنمای{' '}
                    <span dir="ltr" className="font-mono">
                      {revealedHints + 1}/{stage.hintsFa.length}
                    </span>
                  </span>
                </TactileButton>
              ) : (
                <span className="text-xs font-medium text-slate-500">
                  همهٔ راهنماها باز شدند
                </span>
              )}
            </div>

            {revealedHints === 0 ? (
              <p className="mt-3 text-xs leading-6 text-slate-500">
                اگر گیر افتادید، هر بار فقط یک راهنما باز کنید (هر راهنما ۱۵-
                امتیاز دارد؛ حل بدون راهنما امتیاز دقت می‌گیرد).
              </p>
            ) : (
              <ol className="mt-3 divide-y divide-slate-100">
                {stage.hintsFa.slice(0, revealedHints).map((hint, idx) => (
                  <li
                    key={hint}
                    className="py-2.5 text-sm leading-[1.7] text-slate-700 first:pt-0 last:pb-0"
                  >
                    <span className="font-bold text-[#00629B]">
                      راهنمای {idx + 1}:{' '}
                    </span>
                    {hint}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <button
              type="button"
              aria-expanded={glossaryOpen}
              onClick={() => setGlossaryOpen((prev) => !prev)}
              className="flex min-h-10 w-full items-center justify-between text-right text-base font-bold text-[#0B1220] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629B]"
            >
              <span>واژه‌نامهٔ کلیدی ({stage.glossary.length})</span>
              <svg
                viewBox="0 0 20 20"
                className={`motion-safe-transition h-4 w-4 text-slate-500 transition-transform duration-150 ${
                  glossaryOpen ? 'rotate-180' : ''
                }`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M5 7.5L10 12.5L15 7.5" />
              </svg>
            </button>

            {glossaryOpen ? (
              <dl className="mt-3 divide-y divide-slate-100 border-t border-slate-100 pt-2">
                {stage.glossary.map((item) => (
                  <div key={item.termEn} className="py-2.5 last:pb-0">
                    <dt className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-bold text-[#0B1220]">
                      <span>{item.termFa}</span>
                      <span
                        dir="ltr"
                        translate="no"
                        className="font-mono text-xs font-medium text-[#00629B]"
                      >
                        {item.termEn}
                      </span>
                    </dt>
                    <dd className="mt-1 text-xs leading-6 text-slate-600">
                      {item.shortDefFa}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </section>
        </div>
      </div>

      {/* Bottom Previous / Next Stage Navigation */}
      <nav
        aria-label="جابه‌جایی بین مراحل"
        className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
      >
        <TactileButton
          disabled={!hasPrev}
          aria-label="رفتن به مرحلهٔ قبل"
          onClick={() => onNavigateStage(stage.order - 1)}
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span>→ مرحلهٔ قبل</span>
        </TactileButton>

        {hasNext ? (
          <TactileButton
            aria-label="رفتن به مرحلهٔ بعد"
            onClick={handleNextClick}
            className="min-h-11 rounded-lg bg-[#00629B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#004E7C]"
          >
            <span>
              {nextLockedForGuest ? '🔒 مرحلهٔ بعد ←' : 'مرحلهٔ بعد ←'}
            </span>
          </TactileButton>
        ) : (
          <span className="rounded-lg bg-[#ECFDF5] px-3.5 py-2 text-xs font-bold text-[#047857]">
            پایان مسیر ۸ مرحله‌ای
          </span>
        )}
      </nav>
    </div>
  )
}
