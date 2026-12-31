import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { AuthGate } from './components/AuthGate.tsx'
import { BrandLogos } from './components/BrandLogos.tsx'
import { GuestGateModal } from './components/GuestGateModal.tsx'
import { JourneyMap } from './components/JourneyMap.tsx'
import {
  StageLayout,
  type StageMissionItem,
} from './components/StageLayout.tsx'
import { TopHud } from './components/TopHud.tsx'
import { TactileButton } from './components/ui/TactileButton.tsx'
import { Stage1CircuitLab } from './components/labs/Stage1CircuitLab.tsx'
import { Stage2TransistorLab } from './components/labs/Stage2TransistorLab.tsx'
import { Stage3GatesLab } from './components/labs/Stage3GatesLab.tsx'
import { Stage4AdderLab } from './components/labs/Stage4AdderLab.tsx'
import { Stage5MemoryLab } from './components/labs/Stage5MemoryLab.tsx'
import { Stage6AluLab } from './components/labs/Stage6AluLab.tsx'
import { Stage7CpuLab } from './components/labs/Stage7CpuLab.tsx'
import { Stage8HelloWorldLab } from './components/labs/Stage8HelloWorldLab.tsx'
import { STAGES } from './content/stages/index.ts'
import {
  calculateStageScore,
  createStageTimer,
  formatDurationMmSs,
  getElapsedSeconds,
  pauseTimer,
  startOrResumeTimer,
  type StageTimerState,
} from './engine/scoring.ts'
import {
  apiClient,
  type AuthSession,
  type FacultyComparisonRow,
  type LeaderboardEntry,
  type LeaderboardFilters,
  type ProfileUpdatePayload,
  type PublicConfigResponse,
  type SignInResult,
} from './services/api.ts'
import {
  clearGuestStage1Payload,
  computeProgressTotals,
  hydrateProgressFromServer,
  loadGuestStage1Payload,
  loadProgressForUser,
  loadSoundPreference,
  markMissionCompletedInProgress,
  mergeGuestStage1IntoUser,
  recordStageCompletionInProgress,
  resetProgressForUser,
  saveGuestStage1Payload,
  saveProgressForUser,
  saveSoundPreference,
  updateBestCodeGolfInProgress,
  type CodeGolfRecord,
  type PersistedProgress,
  type Stage1SolutionPayload,
} from './state/progress.ts'
import {
  playClick,
  playMissionCheck,
  playStageComplete,
  setSoundEnabledState,
} from './state/sound.ts'

const CompletionCardModal = lazy(
  () => import('./components/CompletionCardModal.tsx'),
)
const LeaderboardModal = lazy(
  () => import('./components/LeaderboardModal.tsx'),
)
const RulesPrivacyModal = lazy(
  () => import('./components/RulesPrivacyModal.tsx'),
)
const ProfileModal = lazy(() => import('./components/ProfileModal.tsx'))
const AdminPanel = lazy(() => import('./components/AdminPanel.tsx'))
const NicknameOnboardingModal = lazy(
  () => import('./components/NicknameOnboardingModal.tsx'),
)

const POST_AUTH_STAGE_KEY = 'ethw:post_auth_stage:v1'

function mapAuthErrorCodeToFa(code: string): string {
  switch (code) {
    case 'cancelled':
      return 'ورود با حساب Google لغو شد.'
    case 'invalid_state':
      return 'اعتبار درخواست ورود منقضی شد؛ لطفاً دوباره تلاش کنید.'
    case 'email_unverified':
      return 'ایمیل این حساب Google تأیید نشده است.'
    case 'gmail_only':
      return 'لطفاً با یک حساب Gmail وارد شوید.'
    case 'google_unreachable':
      return 'ارتباط با Google موقتاً برقرار نشد؛ کمی بعد دوباره تلاش کنید.'
    default:
      return 'ورود انجام نشد؛ لطفاً دوباره تلاش کنید.'
  }
}

function consumeUrlAuthErrorFa(): string | null {
  if (typeof window === 'undefined') {
    return null
  }
  const url = new URL(window.location.href)
  const raw = url.searchParams.get('auth_error')
  if (!raw) {
    return null
  }
  url.searchParams.delete('auth_error')
  const cleaned = `${url.pathname}${url.search}${url.hash}` || '/'
  window.history.replaceState({}, '', cleaned)
  return mapAuthErrorCodeToFa(raw)
}

const STAGE_ORDER_TO_ID: Readonly<Record<number, string>> = Object.fromEntries(
  STAGES.map((s) => [s.order, s.id]),
)

const STAGE_MISSION_TEMPLATES: Readonly<
  Record<number, readonly { readonly id: string; readonly labelFa: string }[]>
> = {
  1: [
    { id: 'close-switch', labelFa: 'بستن کلید مدار' },
    { id: 'precision-band', labelFa: 'تنظیم دقیق جریان در بازهٔ 10–15 mA' },
  ],
  2: [
    { id: 'diagnose-cutoff', labelFa: 'تشخیص ناحیهٔ قطع (Vgate < 2.0 V)' },
    { id: 'switch-on', labelFa: 'روشن کردن بار در حالت Switch' },
    { id: 'both-inversions', labelFa: 'تأیید هر دو گذار معکوس‌گر 0→1 و 1→0' },
  ],
  3: [
    { id: 'nand-not', labelFa: 'ساخت NOT فقط با NAND (بهینه: ۱)' },
    { id: 'nand-and', labelFa: 'ساخت AND فقط با NAND (بهینه: ۲)' },
    { id: 'nand-or', labelFa: 'ساخت OR فقط با NAND (بهینه: ۳)' },
  ],
  4: [
    { id: 'half-carry', labelFa: 'دیدن Carry = 1 در نیم‌جمع‌کننده' },
    { id: 'full-111', labelFa: 'آزمایش 1 + 1 + 1 در تمام‌جمع‌کننده' },
    {
      id: 'ripple-target-18',
      labelFa: 'پازل ۴ بیتی: رسیدن به Sum = 0010 (2) و Cout = 1',
    },
  ],
  5: [
    { id: 'sr-set-reset', labelFa: 'آزمایش Set و Reset در لچ SR' },
    { id: 'sr-forbidden', labelFa: 'مشاهدهٔ حالت ممنوع S=1, R=1' },
    {
      id: 'reg-retention',
      labelFa: 'آزمون حفظ داده: ثبت 0x48 و کلاک با WE = 0',
    },
  ],
  6: [
    {
      id: 'alu-ascii-case',
      labelFa: "تبدیل بیتی 'A' (65) به 'a' (97) بدون ADD",
    },
    { id: 'alu-flags-zc', labelFa: 'روشن کردن هم‌زمان ZERO=1 و CARRY=1' },
    { id: 'alu-borrow', labelFa: 'مشاهدهٔ قرض (Borrow) در تفریق SUB' },
  ],
  7: [
    { id: 'cpu-step-2', labelFa: 'اجرای دستی حداقل ۲ گام (Step)' },
    { id: 'cpu-target-42', labelFa: 'پچ RAM برای خروجی دقیق 42 و توقف HLT' },
  ],
  8: [
    { id: 'assemble-run', labelFa: 'اسمبل و اجرای کد برای بررسی باگ' },
    {
      id: 'print-hello-world',
      labelFa: 'رفع باگ اشاره‌گر و چاپ «HELLO WORLD»',
    },
    { id: 'code-golf', labelFa: 'چالش گلفِ کد (IEEE در ≤۷ دستور)' },
  ],
}

interface OutageBannerState {
  readonly messageFa: string
  readonly retryAction?: () => void
}

function StageTimerChip({
  timerRef,
  active,
  frozenSeconds,
}: {
  readonly timerRef: { readonly current: StageTimerState }
  readonly active: boolean
  readonly frozenSeconds?: number
}) {
  const [liveSeconds, setLiveSeconds] = useState(0)

  useEffect(() => {
    if (!active || frozenSeconds !== undefined) {
      return
    }
    const sync = () => {
      setLiveSeconds(getElapsedSeconds(timerRef.current, Date.now()))
    }
    const t = window.setTimeout(sync, 0)
    const id = window.setInterval(sync, 1000)
    return () => {
      window.clearTimeout(t)
      window.clearInterval(id)
    }
  }, [active, frozenSeconds, timerRef])

  const shown = frozenSeconds !== undefined ? frozenSeconds : liveSeconds

  return (
    <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-600">
      زمان:{' '}
      <span
        dir="ltr"
        className="font-mono font-bold text-[#0B1220] tabular-nums"
      >
        {formatDurationMmSs(shown)}
      </span>
    </span>
  )
}

export function App() {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false)
  const [authErrorFa, setAuthErrorFa] = useState<string | null>(() =>
    consumeUrlAuthErrorFa(),
  )
  const [authNetworkErrorFa, setAuthNetworkErrorFa] = useState<string | null>(
    null,
  )
  const [outageBanner, setOutageBanner] = useState<OutageBannerState | null>(
    null,
  )
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadSoundPreference(),
  )
  const [progress, setProgress] = useState<PersistedProgress>(() =>
    loadProgressForUser(null),
  )
  const [selectedOrder, setSelectedOrder] = useState<number | null>(null)
  const [cardModalOpen, setCardModalOpen] = useState(false)
  const [leaderboardOpen, setLeaderboardOpen] = useState(false)
  const [leaderboardFilters, setLeaderboardFilters] =
    useState<LeaderboardFilters>({ major: 'all', entryYear: 'all' })
  const [leaderboardEntries, setLeaderboardEntries] = useState<
    readonly LeaderboardEntry[]
  >([])
  const [leaderboardFaculties, setLeaderboardFaculties] = useState<
    readonly FacultyComparisonRow[]
  >([])
  const [leaderboardLoading, setLeaderboardLoading] = useState(false)
  const [leaderboardErrorFa, setLeaderboardErrorFa] = useState<string | null>(
    null,
  )
  const [rulesModalState, setRulesModalState] = useState<{
    readonly open: boolean
    readonly tab: 'rules' | 'privacy'
  }>({ open: false, tab: 'rules' })
  const [profileOpen, setProfileOpen] = useState(false)
  const [publicConfig, setPublicConfig] = useState<PublicConfigResponse>({
    status: 'open',
    notice: '',
    googleAuthEnabled: false,
    adminPasswordLoginEnabled: true,
    allowNonGmail: false,
  })
  const [guestModalTargetOrder, setGuestModalTargetOrder] = useState<
    number | null
  >(null)
  const [pendingUnlockStageOrder, setPendingUnlockStageOrder] = useState<
    number | null
  >(null)
  const [sessionHoursLeft, setSessionHoursLeft] = useState<number | null>(null)

  const timerRef = useRef<StageTimerState>(createStageTimer(0))
  const hintsUsedRef = useRef(0)
  const mistakesRef = useRef(0)
  const verifySessionRef = useRef<() => Promise<AuthSession | null>>(async () => null)
  const completeStageRef = useRef<
    (
      stageId: string,
      stageOrder: number,
      options?: {
        readonly precisionAchieved?: boolean
        readonly codeGolfBonus?: boolean
        readonly payload?: unknown
      },
    ) => Promise<void>
  >(async () => {})

  useEffect(() => {
    setSoundEnabledState(soundEnabled)
  }, [soundEnabled])

  const refreshLeaderboard = useCallback(
    async (
      currentUserId?: string,
      nextFilters: LeaderboardFilters = leaderboardFilters,
    ) => {
      setLeaderboardLoading(true)
      setLeaderboardErrorFa(null)
      try {
        const res = await apiClient.getLeaderboardWithFaculties(
          currentUserId,
          nextFilters,
        )
        setLeaderboardEntries(res.entries)
        setLeaderboardFaculties(res.faculties)
      } catch (err) {
        setLeaderboardErrorFa(
          err instanceof Error
            ? err.message
            : 'دریافت جدول امتیازات با خطا مواجه شد.',
        )
      } finally {
        setLeaderboardLoading(false)
      }
    },
    [leaderboardFilters],
  )

  const syncServerProgress = useCallback(async (userId: string) => {
    try {
      const serverProg = await apiClient.getMyProgress()
      if (serverProg) {
        const hydrated = hydrateProgressFromServer(
          userId,
          serverProg.completions,
          STAGE_ORDER_TO_ID,
        )
        setProgress(hydrated)
      }
    } catch {
      // Keep local snapshot if offline
    }
  }, [])

  const bootstrapSession = useCallback(async () => {
    setAuthNetworkErrorFa(null)
    const [res, cfg] = await Promise.all([
      apiClient.getSession(),
      apiClient.getPublicConfig().catch(
        () =>
          ({
            status: 'open',
            notice: '',
            googleAuthEnabled: false,
            adminPasswordLoginEnabled: true,
            allowNonGmail: false,
          }) as PublicConfigResponse,
      ),
    ])
    setPublicConfig(cfg)
    if (res.networkErrorFa) {
      setAuthNetworkErrorFa(res.networkErrorFa)
    }
    if (res.expired) {
      setSession(null)
      setSelectedOrder(null)
      setSessionExpiredNotice(true)
      setAuthReady(true)
      return
    }
    if (res.session) {
      setSession(res.session)
      if (res.session.user.role !== 'admin') {
        if (!res.session.user.isGuest) {
          const merged = mergeGuestStage1IntoUser(res.session.user.id)
          setProgress(merged)

          const guestStage1Payload = loadGuestStage1Payload()
          if (guestStage1Payload && apiClient.mode === 'remote-api') {
            try {
              await apiClient.startStage(1)
              const outcome = await apiClient.submitStageSolution(
                1,
                guestStage1Payload,
              )
              if (outcome.ok) {
                clearGuestStage1Payload()
              }
            } catch {
              // Keep payload if offline temporarily
            }
          }
          await syncServerProgress(res.session.user.id)

          try {
            const rawTarget = window.sessionStorage?.getItem(POST_AUTH_STAGE_KEY)
            if (rawTarget) {
              window.sessionStorage.removeItem(POST_AUTH_STAGE_KEY)
              const parsedOrder = Number(rawTarget)
              if (Number.isInteger(parsedOrder) && parsedOrder >= 1 && parsedOrder <= STAGES.length) {
                if (res.session.user.onboardingCompleted === false) {
                  setPendingUnlockStageOrder(parsedOrder)
                } else {
                  hintsUsedRef.current = 0
                  mistakesRef.current = 0
                  timerRef.current = startOrResumeTimer(
                    createStageTimer(0),
                    Date.now(),
                  )
                  if (apiClient.mode === 'remote-api') {
                    void apiClient.startStage(parsedOrder).catch(() => {})
                  }
                  setSelectedOrder(parsedOrder)
                }
              }
            }
          } catch {
            // Ignore sessionStorage read errors
          }
        } else {
          setProgress(loadProgressForUser(res.session.user.id))
        }
        void refreshLeaderboard(res.session.user.id)
      }
    } else {
      setSession(null)
    }
    setAuthReady(true)
  }, [refreshLeaderboard, syncServerProgress])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void bootstrapSession()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [bootstrapSession])

  const verifySessionOrExpire = useCallback(async () => {
    const res = await apiClient.getSession()
    if (res.expired) {
      timerRef.current = pauseTimer(timerRef.current, Date.now())
      setSession(null)
      setSelectedOrder(null)
      setSessionExpiredNotice(true)
      return null
    }
    if (res.networkErrorFa) {
      setOutageBanner({
        messageFa: res.networkErrorFa,
        retryAction: () => void verifySessionRef.current(),
      })
    }
    return res.session
  }, [])

  useEffect(() => {
    verifySessionRef.current = verifySessionOrExpire
  }, [verifySessionOrExpire])

  useEffect(() => {
    if (!session || session.user.isGuest) {
      return
    }
    const updateHours = () => {
      setSessionHoursLeft(
        Math.max(
          1,
          Math.ceil((session.expiresAtMs - Date.now()) / (60 * 60 * 1000)),
        ),
      )
    }
    const timer = window.setTimeout(updateHours, 0)
    const interval = window.setInterval(updateHours, 60_000)
    return () => {
      window.clearTimeout(timer)
      window.clearInterval(interval)
    }
  }, [session])

  useEffect(() => {
    const handleFocus = () => {
      void apiClient
        .getPublicConfig()
        .then((cfg) => setPublicConfig(cfg))
        .catch(() => {})
      if (session) {
        void verifySessionOrExpire()
      }
    }
    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [session, verifySessionOrExpire])

  useEffect(() => {
    if (selectedOrder === null || !session) {
      return
    }
    const handleVisibility = () => {
      const now = Date.now()
      if (document.visibilityState === 'hidden') {
        timerRef.current = pauseTimer(timerRef.current, now)
      } else {
        timerRef.current = startOrResumeTimer(timerRef.current, now)
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [selectedOrder, session])

  const activeUserId = session?.user.id ?? null

  const updateProgress = useCallback(
    (updater: (prev: PersistedProgress) => PersistedProgress) => {
      setProgress((prev) => {
        const next = updater(prev)
        saveProgressForUser(activeUserId, next)
        return next
      })
    },
    [activeUserId],
  )

  const finalizeAuthenticatedEntry = useCallback(
    async (authedSession: AuthSession) => {
      setSessionExpiredNotice(false)
      setAuthNetworkErrorFa(null)
      setOutageBanner(null)
      setSession(authedSession)

      if (authedSession.user.role === 'admin') {
        setSelectedOrder(null)
        setGuestModalTargetOrder(null)
        return
      }

      const merged = mergeGuestStage1IntoUser(authedSession.user.id)
      setProgress(merged)

      // If guest solved Stage 1 with a valid solution payload, submit it to earn server-verified points
      const guestStage1Payload = loadGuestStage1Payload()
      if (guestStage1Payload && apiClient.mode === 'remote-api') {
        try {
          await apiClient.startStage(1)
          const outcome = await apiClient.submitStageSolution(
            1,
            guestStage1Payload,
          )
          if (outcome.ok) {
            clearGuestStage1Payload()
          }
        } catch {
          // Keep payload for next retry if server failed temporarily
        }
      } else if (merged.stageRecords['stage-01'] && apiClient.mode === 'local-mock') {
        const s1 = merged.stageRecords['stage-01']
        await apiClient.submitStageResult(authedSession, {
          stageId: 'stage-01',
          stageOrder: 1,
          score: s1.score,
          elapsedSeconds: s1.elapsedSeconds,
          hintsUsed: s1.hintsUsed,
          mistakes: s1.mistakes,
          precisionBonus: s1.precisionBonus,
          completedAtMs: s1.completedAtMs,
        })
      }

      if (apiClient.mode === 'remote-api') {
        await syncServerProgress(authedSession.user.id)
      }
      await refreshLeaderboard(authedSession.user.id)

      if (guestModalTargetOrder !== null) {
        const target = STAGES.find((s) => s.order === guestModalTargetOrder)
        if (target) {
          hintsUsedRef.current = 0
          mistakesRef.current = 0
          timerRef.current = startOrResumeTimer(createStageTimer(0), Date.now())
          if (apiClient.mode === 'remote-api') {
            void apiClient.startStage(target.order).catch(() => {})
          }
          setSelectedOrder(target.order)
        }
        setGuestModalTargetOrder(null)
      }
    },
    [guestModalTargetOrder, refreshLeaderboard, syncServerProgress],
  )

  const handleAdminLogin = useCallback(
    async (email: string, password: string): Promise<SignInResult> => {
      const res = await apiClient.loginWithGmail(email, password)
      if (!res.ok) {
        return res
      }
      setAuthErrorFa(null)
      await finalizeAuthenticatedEntry(res.session)
      return res
    },
    [finalizeAuthenticatedEntry],
  )

  const handleGoogleSignIn = useCallback(
    (targetStageOrder?: number | null) => {
      setAuthErrorFa(null)
      if (targetStageOrder !== null && targetStageOrder !== undefined) {
        try {
          window.sessionStorage?.setItem(
            POST_AUTH_STAGE_KEY,
            String(targetStageOrder),
          )
        } catch {
          // Ignore sessionStorage errors
        }
      }
      if (apiClient.mode === 'local-mock') {
        void apiClient
          .signInWithGmail('student@gmail.com', 'دانشجوی آزمایشگاه')
          .then(async (res) => {
            if (res.ok) {
              await finalizeAuthenticatedEntry(res.session)
            }
          })
        return
      }
      window.location.assign(apiClient.getGoogleAuthStartUrl('/'))
    },
    [finalizeAuthenticatedEntry],
  )

  const handleEnterGuest = useCallback(async () => {
    const guestSession = await apiClient.enterGuestMode()
    setSessionExpiredNotice(false)
    setAuthErrorFa(null)
    setAuthNetworkErrorFa(null)
    setOutageBanner(null)
    setSession(guestSession)
    setProgress(loadProgressForUser('guest'))
    setSelectedOrder(null)
    void refreshLeaderboard(undefined)
  }, [refreshLeaderboard])

  const handleSignOut = useCallback(async () => {
    timerRef.current = pauseTimer(timerRef.current, Date.now())
    await apiClient.signOut()
    setSession(null)
    setSelectedOrder(null)
    setLeaderboardOpen(false)
    setCardModalOpen(false)
    setProfileOpen(false)
  }, [])

  const handleSelectStage = useCallback(
    async (order: number) => {
      const validSession = await verifySessionOrExpire()
      if (!validSession || validSession.user.role === 'admin') {
        return
      }
      if (validSession.user.isGuest && order > 1) {
        setGuestModalTargetOrder(order)
        return
      }
      const target = STAGES.find((s) => s.order === order)
      if (!target) {
        return
      }
      hintsUsedRef.current = 0
      mistakesRef.current = 0
      timerRef.current = startOrResumeTimer(createStageTimer(0), Date.now())
      setSelectedOrder(order)
      updateProgress((prev) => ({ ...prev, activeStageId: target.id }))

      if (!validSession.user.isGuest && apiClient.mode === 'remote-api') {
        void apiClient.startStage(order).catch((err) => {
          setOutageBanner({
            messageFa:
              err instanceof Error
                ? err.message
                : 'ارتباط با سرور برای ثبت شروع مرحله برقرار نشد.',
            retryAction: () => void apiClient.startStage(order),
          })
        })
      }

      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' })
      }
    },
    [updateProgress, verifySessionOrExpire],
  )

  const handleBackToMap = useCallback(() => {
    timerRef.current = pauseTimer(timerRef.current, Date.now())
    setSelectedOrder(null)
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
  }, [])

  const handleMissionComplete = useCallback(
    (stageId: string, missionId: string) => {
      setProgress((prev) => {
        const already = (prev.missionsByStage[stageId] ?? []).includes(
          missionId,
        )
        if (already) {
          return prev
        }
        playMissionCheck()
        const next = markMissionCompletedInProgress(prev, stageId, missionId)
        saveProgressForUser(activeUserId, next)
        return next
      })
    },
    [activeUserId],
  )

  const handleMistake = useCallback(() => {
    mistakesRef.current += 1
  }, [])

  const handleCompleteStage = useCallback(
    async (
      stageId: string,
      stageOrder: number,
      options?: {
        readonly precisionAchieved?: boolean
        readonly codeGolfBonus?: boolean
        readonly payload?: unknown
      },
    ) => {
      const validSession = await verifySessionOrExpire()
      if (!validSession || validSession.user.role === 'admin') {
        return
      }

      const now = Date.now()
      const finalElapsed = getElapsedSeconds(timerRef.current, now)
      timerRef.current = pauseTimer(timerRef.current, now)

      if (
        validSession.user.isGuest &&
        stageOrder === 1 &&
        options?.payload &&
        typeof options.payload === 'object'
      ) {
        saveGuestStage1Payload(options.payload as Stage1SolutionPayload)
      }

      const localBreakdown = calculateStageScore({
        stageOrder,
        elapsedSeconds: finalElapsed,
        hintsUsed: hintsUsedRef.current,
        mistakes: mistakesRef.current,
        precisionAchieved: options?.precisionAchieved ?? false,
        codeGolfBonus: options?.codeGolfBonus ?? false,
      })

      let finalScore = localBreakdown.finalScore
      let finalTime = localBreakdown.elapsedSeconds
      let finalHints = hintsUsedRef.current
      let finalMistakes = mistakesRef.current
      let finalPrecision = localBreakdown.precisionBonus > 0

      if (
        !validSession.user.isGuest &&
        apiClient.mode === 'remote-api' &&
        options?.payload !== undefined
      ) {
        const submitRes = await apiClient.submitStageSolution(
          stageOrder,
          options.payload,
        )
        if (submitRes.expired) {
          setSession(null)
          setSelectedOrder(null)
          setSessionExpiredNotice(true)
          return
        }
        if (submitRes.ok && submitRes.score !== undefined) {
          setOutageBanner(null)
          finalScore = submitRes.score
          finalTime = submitRes.elapsedSeconds ?? finalTime
          finalHints = submitRes.hintsUsed ?? finalHints
          finalMistakes = submitRes.mistakes ?? finalMistakes
          finalPrecision = submitRes.precisionBonus ?? finalPrecision
        } else if (!submitRes.ok && submitRes.errorFa) {
          setOutageBanner({
            messageFa: submitRes.errorFa,
            retryAction: submitRes.retryable
              ? () => void completeStageRef.current(stageId, stageOrder, options)
              : undefined,
          })
        }
      } else if (!validSession.user.isGuest && apiClient.mode === 'local-mock') {
        await apiClient.submitStageResult(validSession, {
          stageId,
          stageOrder,
          score: finalScore,
          elapsedSeconds: finalTime,
          hintsUsed: finalHints,
          mistakes: finalMistakes,
          precisionBonus: finalPrecision,
          completedAtMs: now,
        })
      }

      const record = {
        stageOrder,
        score: finalScore,
        elapsedSeconds: finalTime,
        hintsUsed: finalHints,
        mistakes: finalMistakes,
        precisionBonus: finalPrecision,
        completedAtMs: now,
      }

      let newlyCompleted = false
      setProgress((prev) => {
        newlyCompleted = !prev.completedStageIds.includes(stageId)
        const next = recordStageCompletionInProgress(prev, stageId, record)
        saveProgressForUser(validSession.user.id, next)
        return next
      })

      if (newlyCompleted) {
        playStageComplete()
      }

      await refreshLeaderboard(validSession.user.id)
    },
    [verifySessionOrExpire, refreshLeaderboard],
  )

  useEffect(() => {
    completeStageRef.current = handleCompleteStage
  }, [handleCompleteStage])

  const handleRecordCodeGolf = useCallback(
    (record: CodeGolfRecord) => {
      updateProgress((prev) => updateBestCodeGolfInProgress(prev, record))
    },
    [updateProgress],
  )

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev
      setSoundEnabledState(next)
      saveSoundPreference(next)
      if (next) playClick()
      return next
    })
  }, [])

  const handleResetProgress = useCallback(() => {
    const cleared = resetProgressForUser(activeUserId)
    setProgress(cleared)
    setSelectedOrder(null)
  }, [activeUserId])

  const handleUpdateProfile = useCallback(
    async (payload: ProfileUpdatePayload) => {
      const updated = await apiClient.updateProfile(payload)
      if (updated) {
        setSession(updated)
        updateProgress((prev) => ({
          ...prev,
          cardUserName: updated.user.displayName,
        }))
        await refreshLeaderboard(updated.user.id)
      }
    },
    [refreshLeaderboard, updateProgress],
  )

  const handleUpdateDisplayName = useCallback(
    async (nextName: string) => {
      await handleUpdateProfile({ displayName: nextName })
    },
    [handleUpdateProfile],
  )

  const handleCompleteOnboarding = useCallback(
    async (payload: ProfileUpdatePayload) => {
      await handleUpdateProfile({
        ...payload,
        markOnboardingComplete: true,
      })
      if (pendingUnlockStageOrder !== null) {
        const order = pendingUnlockStageOrder
        setPendingUnlockStageOrder(null)
        hintsUsedRef.current = 0
        mistakesRef.current = 0
        timerRef.current = startOrResumeTimer(createStageTimer(0), Date.now())
        if (apiClient.mode === 'remote-api') {
          void apiClient.startStage(order).catch(() => {})
        }
        setSelectedOrder(order)
      }
    },
    [handleUpdateProfile, pendingUnlockStageOrder],
  )

  const currentStage = useMemo(
    () =>
      selectedOrder !== null
        ? (STAGES.find((s) => s.order === selectedOrder) ?? null)
        : null,
    [selectedOrder],
  )

  const { totalScore, totalTimeSeconds, completedCount } = useMemo(
    () => computeProgressTotals(progress),
    [progress],
  )

  const missingStageOrders = useMemo(
    () =>
      STAGES.filter((s) => !progress.completedStageIds.includes(s.id)).map(
        (s) => s.order,
      ),
    [progress.completedStageIds],
  )

  const currentMissions: readonly StageMissionItem[] = useMemo(() => {
    if (!currentStage) {
      return []
    }
    const doneList = progress.missionsByStage[currentStage.id] ?? []
    return (STAGE_MISSION_TEMPLATES[currentStage.order] ?? []).map((m) => ({
      id: m.id,
      labelFa: m.labelFa,
      done: doneList.includes(m.id),
    }))
  }, [currentStage, progress.missionsByStage])

  const renderWorkbench = (stageOrder: number, stageId: string) => {
    const isCompleted = progress.completedStageIds.includes(stageId)
    const onComplete = (opts?: {
      readonly precisionAchieved?: boolean
      readonly codeGolfBonus?: boolean
      readonly payload?: unknown
    }) => {
      void handleCompleteStage(stageId, stageOrder, opts)
    }
    const onMission = (missionId: string) =>
      handleMissionComplete(stageId, missionId)

    switch (stageOrder) {
      case 1:
        return (
          <Stage1CircuitLab
            isCompleted={isCompleted}
            onMission={onMission}
            onMistake={handleMistake}
            onComplete={onComplete}
          />
        )
      case 2:
        return (
          <Stage2TransistorLab
            isCompleted={isCompleted}
            onMission={onMission}
            onMistake={handleMistake}
            onComplete={onComplete}
          />
        )
      case 3:
        return (
          <Stage3GatesLab
            isCompleted={isCompleted}
            onMission={onMission}
            onMistake={handleMistake}
            onComplete={onComplete}
          />
        )
      case 4:
        return (
          <Stage4AdderLab
            isCompleted={isCompleted}
            onMission={onMission}
            onMistake={handleMistake}
            onComplete={onComplete}
          />
        )
      case 5:
        return (
          <Stage5MemoryLab
            isCompleted={isCompleted}
            onMission={onMission}
            onMistake={handleMistake}
            onComplete={onComplete}
          />
        )
      case 6:
        return (
          <Stage6AluLab
            isCompleted={isCompleted}
            onMission={onMission}
            onMistake={handleMistake}
            onComplete={onComplete}
          />
        )
      case 7:
        return (
          <Stage7CpuLab
            isCompleted={isCompleted}
            onMission={onMission}
            onMistake={handleMistake}
            onComplete={onComplete}
          />
        )
      case 8:
        return (
          <Stage8HelloWorldLab
            isCompleted={isCompleted}
            codeGolfBest={progress.codeGolfBest}
            onMission={onMission}
            onMistake={handleMistake}
            onComplete={onComplete}
            onRecordCodeGolf={handleRecordCodeGolf}
            onOpenCompletionCard={() => setCardModalOpen(true)}
          />
        )
      default:
        return null
    }
  }

  const isGuest = session?.user.isGuest ?? false
  const isAdminSession = authReady && session?.user.role === 'admin'

  const competitionBannerText = useMemo(() => {
    const notice = publicConfig.notice.trim()
    if (publicConfig.status === 'paused') {
      return notice
        ? `مسابقه موقتاً متوقف است — ${notice}`
        : 'مسابقه موقتاً متوقف است؛ آزمایشگاه‌ها و جدول امتیازات قابل مشاهده هستند اما ثبت امتیاز جدید فعلاً بسته است.'
    }
    if (publicConfig.status === 'ended') {
      return notice
        ? `مسابقه به پایان رسیده است — ${notice}`
        : 'مسابقه به پایان رسیده است؛ امکان ثبت امتیاز جدید وجود ندارد اما کارنامه و جدول رتبه‌بندی فعال است.'
    }
    return notice
  }, [publicConfig])

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F8FAFC] text-[#0B1220]">
      {isAdminSession && session ? (
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center py-20 text-sm text-slate-600">
              در حال بارگذاری پنل مدیریت…
            </div>
          }
        >
          <AdminPanel
            currentUserId={session.user.id}
            adminEmail={session.user.email}
            onSettingsUpdated={(cfg) => setPublicConfig(cfg)}
            onSignOut={() => void handleSignOut()}
          />
        </Suspense>
      ) : (
        <>
          <TopHud
            completedCount={completedCount}
            totalStages={STAGES.length}
            totalScore={totalScore}
            soundEnabled={soundEnabled}
            inStageView={currentStage !== null}
            session={session}
            sessionHoursLeft={
              session && !session.user.isGuest ? sessionHoursLeft : null
            }
            onToggleSound={handleToggleSound}
            onGoHome={handleBackToMap}
            onOpenLeaderboard={() => {
              void refreshLeaderboard(session?.user.id)
              setLeaderboardOpen(true)
            }}
            onOpenRulesPrivacy={() =>
              setRulesModalState({ open: true, tab: 'rules' })
            }
            onOpenProfile={() => setProfileOpen(true)}
            onOpenUpgradeModal={() => setGuestModalTargetOrder(2)}
            onSignOut={() => void handleSignOut()}
          />

          {competitionBannerText ? (
            <div
              role="status"
              className={`border-b px-4 py-2.5 text-xs font-semibold ${
                publicConfig.status === 'ended'
                  ? 'border-slate-200 bg-slate-100 text-slate-800'
                  : publicConfig.status === 'paused'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-sky-200 bg-[#EEF6FB] text-[#00629B]'
              }`}
            >
              <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 sm:px-2">
                <span>{competitionBannerText}</span>
              </div>
            </div>
          ) : null}

          {outageBanner ? (
            <div
              role="alert"
              className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800"
            >
              <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 sm:px-2">
                <span>{outageBanner.messageFa}</span>
                <div className="flex items-center gap-2">
                  {outageBanner.retryAction ? (
                    <TactileButton
                      onClick={() => {
                        const action = outageBanner.retryAction
                        setOutageBanner(null)
                        action?.()
                      }}
                      className="min-h-8 rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-bold text-red-700 hover:bg-red-100"
                    >
                      تلاش مجدد
                    </TactileButton>
                  ) : null}
                  <button
                    type="button"
                    aria-label="بستن پیام خطا"
                    onClick={() => setOutageBanner(null)}
                    className="min-h-8 rounded-md px-2 py-1 text-red-700 hover:bg-red-100"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <main className="flex flex-1 flex-col">
            {!authReady ? (
              <div className="flex flex-1 items-center justify-center py-20 text-sm text-slate-600">
                در حال بررسی نشست…
              </div>
            ) : !session ? (
              <AuthGate
                expiredNotice={sessionExpiredNotice}
                authErrorFa={authErrorFa}
                networkErrorFa={authNetworkErrorFa}
                googleAuthEnabled={publicConfig.googleAuthEnabled}
                adminPasswordLoginEnabled={
                  publicConfig.adminPasswordLoginEnabled
                }
                isLocalMock={apiClient.mode === 'local-mock'}
                onGoogleSignIn={() => handleGoogleSignIn(null)}
                onAdminLogin={handleAdminLogin}
                onEnterGuest={handleEnterGuest}
                onOpenRulesPrivacy={(tab = 'rules') =>
                  setRulesModalState({ open: true, tab })
                }
                onRetryConnection={() => void bootstrapSession()}
              />
            ) : currentStage ? (
              <StageLayout
                key={currentStage.id}
                stage={currentStage}
                totalStages={STAGES.length}
                isCompleted={progress.completedStageIds.includes(currentStage.id)}
                isGuest={isGuest}
                timerSlot={
                  <StageTimerChip
                    timerRef={timerRef}
                    active={currentStage !== null && session !== null}
                    frozenSeconds={
                      progress.stageRecords[currentStage.id]?.elapsedSeconds
                    }
                  />
                }
                stageScoreRecord={progress.stageRecords[currentStage.id]}
                completedCount={completedCount}
                totalScore={totalScore}
                totalTimeSeconds={totalTimeSeconds}
                missingStageOrders={missingStageOrders}
                missions={currentMissions}
                onBackToMap={handleBackToMap}
                onNavigateStage={(order) => void handleSelectStage(order)}
                onLockedNextClick={(nextOrder) =>
                  setGuestModalTargetOrder(nextOrder)
                }
                onOpenCompletionCard={() => setCardModalOpen(true)}
                onOpenLeaderboard={() => {
                  void refreshLeaderboard(session.user.id)
                  setLeaderboardOpen(true)
                }}
                onHintsRevealedChange={(count) => {
                  const prev = hintsUsedRef.current
                  hintsUsedRef.current = count
                  if (
                    count > prev &&
                    !isGuest &&
                    apiClient.mode === 'remote-api'
                  ) {
                    void apiClient.recordHint(currentStage.order).catch(() => {})
                  }
                }}
              >
                {renderWorkbench(currentStage.order, currentStage.id)}
              </StageLayout>
            ) : (
              <JourneyMap
                stages={STAGES}
                completedStageIds={progress.completedStageIds}
                stageRecords={progress.stageRecords}
                activeStageId={progress.activeStageId}
                totalScore={totalScore}
                totalTimeSeconds={totalTimeSeconds}
                isGuest={isGuest}
                onSelectStage={(order) => void handleSelectStage(order)}
                onLockedStageClick={(order) => setGuestModalTargetOrder(order)}
                onOpenCompletionCard={() => setCardModalOpen(true)}
                onOpenLeaderboard={() => {
                  void refreshLeaderboard(session.user.id)
                  setLeaderboardOpen(true)
                }}
                onResetProgress={handleResetProgress}
              />
            )}
          </main>

          <GuestGateModal
            open={guestModalTargetOrder !== null}
            targetStageOrder={guestModalTargetOrder}
            googleAuthEnabled={publicConfig.googleAuthEnabled}
            isLocalMock={apiClient.mode === 'local-mock'}
            onGoogleSignIn={(order) => handleGoogleSignIn(order)}
            onClose={() => setGuestModalTargetOrder(null)}
          />

          <Suspense fallback={null}>
            {session &&
            !session.user.isGuest &&
            session.user.role !== 'admin' &&
            session.user.onboardingCompleted === false ? (
              <NicknameOnboardingModal
                open
                user={session.user}
                onComplete={handleCompleteOnboarding}
              />
            ) : null}
            {leaderboardOpen ? (
              <LeaderboardModal
                key={progress.cardUserName || session?.user.displayName || 'guest'}
                open={leaderboardOpen}
                entries={leaderboardEntries}
                faculties={leaderboardFaculties}
                filters={leaderboardFilters}
                loading={leaderboardLoading}
                errorFa={leaderboardErrorFa}
                totalStages={STAGES.length}
                isLocalMock={apiClient.mode === 'local-mock'}
                isGuest={isGuest}
                currentDisplayName={
                  progress.cardUserName || session?.user.displayName || ''
                }
                onChangeFilters={(nextFilters) => {
                  setLeaderboardFilters(nextFilters)
                  void refreshLeaderboard(session?.user.id, nextFilters)
                }}
                onRetry={() => void refreshLeaderboard(session?.user.id)}
                onUpdateDisplayName={handleUpdateDisplayName}
                onOpenRules={() => {
                  setLeaderboardOpen(false)
                  setRulesModalState({ open: true, tab: 'rules' })
                }}
                onClose={() => setLeaderboardOpen(false)}
              />
            ) : null}

            {cardModalOpen ? (
              <CompletionCardModal
                open={cardModalOpen}
                stages={STAGES}
                completedStageIds={progress.completedStageIds}
                codeGolfBest={progress.codeGolfBest}
                userName={progress.cardUserName || session?.user.displayName || ''}
                onChangeUserName={(name) =>
                  updateProgress((prev) => ({ ...prev, cardUserName: name }))
                }
                onClose={() => setCardModalOpen(false)}
              />
            ) : null}

            {rulesModalState.open ? (
              <RulesPrivacyModal
                key={rulesModalState.tab}
                open={rulesModalState.open}
                initialTab={rulesModalState.tab}
                onClose={() =>
                  setRulesModalState((prev) => ({ ...prev, open: false }))
                }
              />
            ) : null}

            {profileOpen && session && !session.user.isGuest ? (
              <ProfileModal
                open={profileOpen}
                user={session.user}
                onSave={handleUpdateProfile}
                onClose={() => setProfileOpen(false)}
              />
            ) : null}
          </Suspense>
        </>
      )}

      {/* Footer Branding: IEEE logo + joint cultural & IEEE attribution */}
      <footer className="mt-10 border-t border-slate-200 bg-white px-4 py-4 sm:px-6">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-2.5 text-center sm:flex-row sm:gap-3 sm:text-right">
          <BrandLogos variant="footer" compact />
          <div className="flex flex-col items-center gap-1.5 text-xs sm:flex-row sm:gap-3 sm:text-sm">
            <span className="font-bold text-[#0B1220]">انجمن علمی IEEE</span>
            <span
              aria-hidden="true"
              className="hidden h-4 w-px bg-slate-300 sm:inline-block"
            />
            <span className="font-medium text-slate-600">
              معاونت فرهنگی و اجتماعی دانشگاه شهید مدنی آذربایجان
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App
