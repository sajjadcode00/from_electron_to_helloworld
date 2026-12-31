import type { AuthSession } from '../services/api.ts'
import { BrandLogos } from './BrandLogos.tsx'
import { TactileButton } from './ui/TactileButton.tsx'
import { UserAvatar } from './ui/UserAvatar.tsx'

interface TopHudProps {
  readonly completedCount: number
  readonly totalStages: number
  readonly totalScore: number
  readonly soundEnabled: boolean
  readonly inStageView: boolean
  readonly session: AuthSession | null
  readonly sessionHoursLeft: number | null
  readonly onToggleSound: () => void
  readonly onGoHome: () => void
  readonly onOpenLeaderboard: () => void
  readonly onOpenRulesPrivacy: () => void
  readonly onOpenProfile: () => void
  readonly onOpenUpgradeModal: () => void
  readonly onSignOut: () => void
}

export function TopHud({
  completedCount,
  totalStages,
  totalScore,
  soundEnabled,
  inStageView,
  session,
  sessionHoursLeft,
  onToggleSound,
  onGoHome,
  onOpenLeaderboard,
  onOpenRulesPrivacy,
  onOpenProfile,
  onOpenUpgradeModal,
  onSignOut,
}: TopHudProps) {
  const progressPct = Math.round((completedCount / totalStages) * 100)
  const isGuest = session?.user.isGuest ?? false
  const userLabel = session
    ? isGuest
      ? 'مهمان'
      : session.user.displayName || session.user.email.split('@')[0]
    : null

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          {inStageView ? (
            <TactileButton
              onClick={onGoHome}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB]"
            >
              <span>نقشهٔ مسیر</span>
            </TactileButton>
          ) : (
            <BrandLogos variant="header" compact />
          )}

          <div className="hidden text-xs font-bold text-[#0B1220] lg:block">
            از الکترون تا{' '}
            <span
              dir="ltr"
              translate="no"
              className="font-mono text-[#00629B]"
            >
              Hello World
            </span>
          </div>
        </div>

        {/* Navigation, User Chip, Rules & Sound */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <TactileButton
            onClick={onOpenRulesPrivacy}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#00629B] hover:bg-[#EEF6FB] hover:text-[#00629B]"
          >
            <span className="hidden sm:inline">قوانین و حریم خصوصی</span>
            <span className="sm:hidden">قوانین</span>
          </TactileButton>

          {session ? (
            <>
              <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs md:inline-flex">
                <span className="text-slate-600">پیشرفت</span>
                <span
                  dir="ltr"
                  className="font-mono font-bold text-[#0B1220] tabular-nums"
                >
                  {completedCount}/{totalStages}
                </span>
              </div>

              <div
                className="hidden items-center gap-1 rounded-lg border border-slate-200 bg-[#EEF6FB] px-2.5 py-1.5 text-xs font-semibold text-[#00629B] sm:inline-flex"
                aria-label={`امتیاز کل: ${totalScore}`}
              >
                <span>امتیاز:</span>
                <span dir="ltr" className="font-mono font-bold tabular-nums">
                  {totalScore}
                </span>
              </div>

              <TactileButton
                onClick={onOpenLeaderboard}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB]"
              >
                <span>امتیازات</span>
              </TactileButton>

              <div className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs">
                {isGuest ? (
                  <>
                    <span
                      title="حالت مهمان — فقط مرحلهٔ ۱ باز است"
                      className="px-1 font-semibold text-amber-700"
                    >
                      مهمان
                    </span>
                    <TactileButton
                      onClick={onOpenUpgradeModal}
                      className="min-h-8 rounded-md bg-[#00629B] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#004E7C]"
                    >
                      ورود با جیمیل
                    </TactileButton>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onOpenProfile}
                      title={`پروفایل · اعتبار نشست: حدود ${sessionHoursLeft ?? 48} ساعت`}
                      className="inline-flex min-h-8 max-w-36 items-center gap-1.5 rounded-md px-1.5 py-1 font-semibold text-[#0B1220] hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#00629B]"
                    >
                      <UserAvatar
                        src={session.user.avatarUrl}
                        name={userLabel ?? 'U'}
                        size="sm"
                      />
                      <span className="truncate">{userLabel}</span>
                    </button>
                    <TactileButton
                      onClick={onSignOut}
                      className="min-h-8 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      خروج
                    </TactileButton>
                  </>
                )}
              </div>
            </>
          ) : null}

          <TactileButton
            silent
            onClick={onToggleSound}
            aria-label={
              soundEnabled ? 'قطع صدای آزمایشگاه' : 'روشن کردن صدای آزمایشگاه'
            }
            aria-pressed={soundEnabled}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border ${
              soundEnabled
                ? 'border-[#00629B]/30 bg-[#EEF6FB] text-[#00629B] hover:border-[#00629B]'
                : 'border-slate-300 bg-white text-slate-500 hover:bg-slate-50'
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

      {/* Razor-thin 2px IEEE Blue progress line integrated along header bottom */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-slate-200/70"
      >
        <div
          className="motion-safe-transition h-full bg-[#00629B] transition-[width] duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </header>
  )
}
