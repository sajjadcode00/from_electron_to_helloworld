import { useState, type ReactNode } from 'react'
import type { StageDefinition } from '../content/schema.ts'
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
  readonly missions: readonly StageMissionItem[]
  readonly onBackToMap: () => void
  readonly onNavigateStage: (order: number) => void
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
  missions,
  onBackToMap,
  onNavigateStage,
  children,
}: StageLayoutProps) {
  const [revealedHints, setRevealedHints] = useState(0)
  const [glossaryOpen, setGlossaryOpen] = useState(false)

  const hasPrev = stage.order > 1
  const hasNext = stage.order < totalStages
  const showSimplifiedBadge = stage.order <= 2
  const doneMissions = missions.filter((m) => m.done).length
  const missionPct =
    missions.length > 0
      ? Math.round((doneMissions / missions.length) * 100)
      : 0

  const nextTeaser = NEXT_STAGE_TEASERS[stage.order]

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Breadcrumb Bar (Roadmap + Stage Indicator only) */}
      <nav
        aria-label="مسیر فعلی مرحله"
        className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2DEC9] bg-white/85 px-4 py-3"
      >
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <TactileButton
            onClick={onBackToMap}
            className="rounded-lg border border-[#CBD5E1] bg-[#F7F5EE] px-3 py-1.5 font-medium text-[#0F172A] hover:bg-[#ECE8D9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
          >
            نقشهٔ مسیر
          </TactileButton>
          <span aria-hidden="true" className="text-slate-400">
            /
          </span>
          <span className="font-semibold text-[#0F172A]">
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
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <span aria-hidden="true">✓</span>
              <span>تکمیل شده</span>
            </span>
          ) : null}
        </div>
      </nav>

      {/* Stage Header & Story */}
      <header className="mb-5 rounded-2xl border border-[#E2DEC9] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p
              dir="ltr"
              className="font-mono text-xs font-semibold tracking-wide text-slate-500 uppercase"
              translate="no"
            >
              Stage {String(stage.order).padStart(2, '0')} — {stage.subtitleEn}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
              {stage.titleFa}
            </h1>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
            نشان مرحله: {stage.badgeTitleFa}
          </div>
        </div>

        <p className="mt-4 text-sm leading-7 text-slate-700 sm:text-base">
          {stage.storyIntroFa}
        </p>

        {/* Goal Banner */}
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-950">
          <span className="font-bold">هدف آزمایشگاه: </span>
          <span>{stage.goalFa}</span>
        </div>

        {/* Live Mini-Mission Checklist */}
        {missions.length > 0 ? (
          <div className="mt-4 rounded-xl border border-[#E2DEC9] bg-[#F7F5EE] p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#0F172A]">
              <span>ماموریت‌های این مرحله</span>
              <span
                dir="ltr"
                className="font-mono text-emerald-700 tabular-nums"
              >
                {doneMissions}/{missions.length} ({missionPct}%)
              </span>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {missions.map((mission) => (
                <li
                  key={mission.id}
                  className={`motion-safe-transition flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                    mission.done
                      ? 'animate-value-pop border-emerald-300 bg-emerald-50 text-emerald-950'
                      : 'border-[#CBD5E1] bg-white text-slate-700'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                      mission.done
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-300 bg-slate-100 text-slate-400'
                    }`}
                  >
                    {mission.done ? '✓' : '○'}
                  </span>
                  <span>{mission.labelFa}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </header>

      {/* Completion Celebration + Badge Stamp Card + Next-Stage Teaser Hook */}
      {isCompleted ? (
        <section
          role="status"
          aria-live="polite"
          className="relative mb-6 overflow-hidden rounded-2xl border-2 border-emerald-400 bg-gradient-to-l from-emerald-50 via-white to-amber-50 p-5 text-[#0F172A] shadow-sm sm:p-6"
        >
          <CelebrationBurst active={isCompleted} />

          <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                <span aria-hidden="true">★</span>
                <span>نشان جدید باز شد: «{stage.badgeTitleFa}»</span>
              </div>
              <p className="text-sm font-bold text-[#0F172A] sm:text-base">
                {stage.completionNoteFa}
              </p>
              {nextTeaser ? (
                <p className="text-xs leading-6 text-slate-700 sm:text-sm">
                  {nextTeaser}
                </p>
              ) : null}
            </div>

            {hasNext ? (
              <TactileButton
                onClick={() => onNavigateStage(stage.order + 1)}
                className="animate-cta-glow shrink-0 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
              >
                <span>بریم مرحلهٔ بعد ←</span>
              </TactileButton>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Main Interactive Workbench */}
      <div className="mb-6">{children}</div>

      {/* EE & CE Insight + Progressive Hints + Glossary */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#E2DEC9] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#0F172A]">
              نکتهٔ برق و کامپیوتر
            </h2>
            {showSimplifiedBadge ? (
              <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                مدل ساده‌شدهٔ آموزشی
              </span>
            ) : null}
          </div>
          <p className="mt-3 text-sm leading-7 text-slate-700">
            {stage.eeInsightFa}
          </p>
          {stage.furtherReadingFa ? (
            <p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-6 text-slate-500">
              {stage.furtherReadingFa}
            </p>
          ) : null}
        </section>

        <div className="space-y-5">
          <section className="rounded-2xl border border-[#E2DEC9] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F172A]">
                راهنماهای مرحله‌ای
              </h2>
              {revealedHints < stage.hintsFa.length ? (
                <TactileButton
                  onClick={() =>
                    setRevealedHints((count) =>
                      Math.min(count + 1, stage.hintsFa.length),
                    )
                  }
                  className="rounded-lg border border-[#CBD5E1] bg-[#F7F5EE] px-3 py-1 text-xs font-semibold text-[#0F172A] hover:bg-[#ECE8D9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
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
              <p className="mt-3 text-xs text-slate-500">
                اگر گیر افتادید، هر بار فقط یک راهنما باز کنید تا لذت کشف راه‌حل
                حفظ شود.
              </p>
            ) : (
              <ol className="mt-3 space-y-2">
                {stage.hintsFa.slice(0, revealedHints).map((hint, idx) => (
                  <li
                    key={hint}
                    className="rounded-xl border border-slate-200 bg-[#F7F5EE] px-3.5 py-2.5 text-sm leading-6 text-slate-800"
                  >
                    <span className="font-bold text-amber-800">
                      راهنمای {idx + 1}:{' '}
                    </span>
                    {hint}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="rounded-2xl border border-[#E2DEC9] bg-white p-5">
            <TactileButton
              aria-expanded={glossaryOpen}
              onClick={() => setGlossaryOpen((prev) => !prev)}
              className="flex w-full items-center justify-between text-right text-base font-bold text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
            >
              <span>واژه‌نامهٔ کلیدی ({stage.glossary.length})</span>
              <span
                aria-hidden="true"
                className="font-mono text-sm text-slate-500"
              >
                {glossaryOpen ? '−' : '+'}
              </span>
            </TactileButton>

            {glossaryOpen ? (
              <dl className="mt-3 space-y-2.5 border-t border-slate-100 pt-3">
                {stage.glossary.map((item) => (
                  <div
                    key={item.termEn}
                    className="rounded-xl bg-[#F7F5EE] px-3.5 py-2.5"
                  >
                    <dt className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-bold text-[#0F172A]">
                      <span>{item.termFa}</span>
                      <span
                        dir="ltr"
                        translate="no"
                        className="font-mono text-xs font-medium text-slate-600"
                      >
                        {item.termEn}
                      </span>
                    </dt>
                    <dd className="mt-1 text-xs leading-6 text-slate-700">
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
        className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2DEC9] bg-white p-4 shadow-xs"
      >
        <TactileButton
          disabled={!hasPrev}
          aria-label="رفتن به مرحلهٔ قبل"
          onClick={() => onNavigateStage(stage.order - 1)}
          className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#F7F5EE] px-4 py-2.5 text-sm font-bold text-[#0F172A] hover:bg-[#ECE8D9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span>→ مرحلهٔ قبل</span>
        </TactileButton>

        {hasNext ? (
          <TactileButton
            aria-label="رفتن به مرحلهٔ بعد"
            onClick={() => onNavigateStage(stage.order + 1)}
            className="min-h-11 rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-bold text-white shadow-2xs hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
          >
            <span>مرحلهٔ بعد ←</span>
          </TactileButton>
        ) : (
          <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800">
            پایان مسیر ۸ مرحله‌ای
          </span>
        )}
      </nav>
    </div>
  )
}
