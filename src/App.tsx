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
  type LeaderboardEntry,
} from './services/api.ts'
import {
  computeProgressTotals,
  loadProgressForUser,
  loadSoundPreference,
  markMissionCompletedInProgress,
  mergeGuestStage1IntoUser,
  recordStageCompletionInProgress,
  resetProgressForUser,
  saveProgressForUser,
  saveSoundPreference,
  updateBestCodeGolfInProgress,
  type CodeGolfRecord,
  type PersistedProgress,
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

/**
 * Isolated 1-second timer readout so ticking does NOT re-render interactive
 * stage workbenches or the rest of the application tree.
 */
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
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadSoundPreference(),
  )
  const [progress, setProgress] = useState<PersistedProgress>(() =>
    loadProgressForUser(null),
  )
  const [selectedOrder, setSelectedOrder] = useState<number | null>(null)
  const [cardModalOpen, setCardModalOpen] = useState(false)
  const [leaderboardOpen, setLeaderboardOpen] = useState(false)
  const [leaderboardEntries, setLeaderboardEntries] = useState<
    readonly LeaderboardEntry[]
  >([])
  const [guestModalTargetOrder, setGuestModalTargetOrder] = useState<
    number | null
  >(null)
  const [sessionHoursLeft, setSessionHoursLeft] = useState<number | null>(null)

  const timerRef = useRef<StageTimerState>(createStageTimer(0))
  const hintsUsedRef = useRef(0)
  const mistakesRef = useRef(0)

  useEffect(() => {
    setSoundEnabledState(soundEnabled)
  }, [soundEnabled])

  const refreshLeaderboard = useCallback(async (currentUserId?: string) => {
    const entries = await apiClient.getLeaderboard(currentUserId)
    setLeaderboardEntries(entries)
  }, [])

  const verifySessionOrExpire = useCallback(async () => {
    const res = await apiClient.getSession()
    if (res.expired) {
      timerRef.current = pauseTimer(timerRef.current, Date.now())
      setSession(null)
      setSelectedOrder(null)
      setSessionExpiredNotice(true)
      return null
    }
    return res.session
  }, [])

  useEffect(() => {
    let cancelled = false
    const init = async () => {
      const res = await apiClient.getSession()
      if (cancelled) return
      if (res.expired) {
        setSessionExpiredNotice(true)
      }
      if (res.session) {
        setSession(res.session)
        setProgress(loadProgressForUser(res.session.user.id))
        await refreshLeaderboard(res.session.user.id)
      } else {
        await refreshLeaderboard(undefined)
      }
      setAuthReady(true)
    }
    void init()
    return () => {
      cancelled = true
    }
  }, [refreshLeaderboard])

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
      if (session) {
        void verifySessionOrExpire()
      }
    }
    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [session, verifySessionOrExpire])

  // Pause/resume active stage timer on tab visibility change without triggering parent re-renders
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

  const handleSignInGmail = useCallback(
    async (email: string, displayName: string, password: string) => {
      const res = await apiClient.signInWithGmail(email, displayName, password)
      if (!res.ok) {
        return res
      }
      setSessionExpiredNotice(false)
      setSession(res.session)
      const merged = mergeGuestStage1IntoUser(res.session.user.id)
      setProgress(merged)

      const stage1Rec = merged.stageRecords['stage-01']
      if (stage1Rec) {
        await apiClient.submitStageResult(res.session, {
          stageId: 'stage-01',
          stageOrder: 1,
          score: stage1Rec.score,
          elapsedSeconds: stage1Rec.elapsedSeconds,
          hintsUsed: stage1Rec.hintsUsed,
          mistakes: stage1Rec.mistakes,
          precisionBonus: stage1Rec.precisionBonus,
          completedAtMs: stage1Rec.completedAtMs,
        })
      }

      await refreshLeaderboard(res.session.user.id)

      if (guestModalTargetOrder !== null) {
        const target = STAGES.find((s) => s.order === guestModalTargetOrder)
        if (target) {
          hintsUsedRef.current = 0
          mistakesRef.current = 0
          timerRef.current = startOrResumeTimer(createStageTimer(0), Date.now())
          setSelectedOrder(target.order)
        }
        setGuestModalTargetOrder(null)
      }
      return { ok: true as const }
    },
    [guestModalTargetOrder, refreshLeaderboard],
  )

  const handleEnterGuest = useCallback(async () => {
    const guestSession = await apiClient.enterGuestMode()
    setSessionExpiredNotice(false)
    setSession(guestSession)
    setProgress(loadProgressForUser('guest'))
    setSelectedOrder(null)
    await refreshLeaderboard(undefined)
  }, [refreshLeaderboard])

  const handleSignOut = useCallback(async () => {
    timerRef.current = pauseTimer(timerRef.current, Date.now())
    await apiClient.signOut()
    setSession(null)
    setSelectedOrder(null)
    setLeaderboardOpen(false)
    setCardModalOpen(false)
  }, [])

  const handleSelectStage = useCallback(
    async (order: number) => {
      const validSession = await verifySessionOrExpire()
      if (!validSession) {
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
      },
    ) => {
      const validSession = await verifySessionOrExpire()
      if (!validSession) {
        return
      }

      const now = Date.now()
      const finalElapsed = getElapsedSeconds(timerRef.current, now)
      timerRef.current = pauseTimer(timerRef.current, now)

      const breakdown = calculateStageScore({
        stageOrder,
        elapsedSeconds: finalElapsed,
        hintsUsed: hintsUsedRef.current,
        mistakes: mistakesRef.current,
        precisionAchieved: options?.precisionAchieved ?? false,
        codeGolfBonus: options?.codeGolfBonus ?? false,
      })

      const record = {
        stageOrder,
        score: breakdown.finalScore,
        elapsedSeconds: breakdown.elapsedSeconds,
        hintsUsed: hintsUsedRef.current,
        mistakes: mistakesRef.current,
        precisionBonus: breakdown.precisionBonus > 0,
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

      await apiClient.submitStageResult(validSession, {
        stageId,
        stageOrder,
        score: record.score,
        elapsedSeconds: record.elapsedSeconds,
        hintsUsed: record.hintsUsed,
        mistakes: record.mistakes,
        precisionBonus: record.precisionBonus,
        completedAtMs: now,
      })

      await refreshLeaderboard(validSession.user.id)
    },
    [verifySessionOrExpire, refreshLeaderboard],
  )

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

  const handleUpdateDisplayName = useCallback(
    async (nextName: string) => {
      const updated = await apiClient.updateDisplayName(nextName)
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

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F8FAFC] text-[#0B1220]">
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
        onOpenUpgradeModal={() => setGuestModalTargetOrder(2)}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex flex-1 flex-col">
        {!authReady ? (
          <div className="flex flex-1 items-center justify-center py-20 text-sm text-slate-600">
            در حال بارگذاری نشست…
          </div>
        ) : !session ? (
          <AuthGate
            expiredNotice={sessionExpiredNotice}
            onSignInGmail={handleSignInGmail}
            onEnterGuest={handleEnterGuest}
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
            missions={currentMissions}
            onBackToMap={handleBackToMap}
            onNavigateStage={(order) => void handleSelectStage(order)}
            onLockedNextClick={(nextOrder) =>
              setGuestModalTargetOrder(nextOrder)
            }
            onHintsRevealedChange={(count) => {
              hintsUsedRef.current = count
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
        onSignInGmail={handleSignInGmail}
        onClose={() => setGuestModalTargetOrder(null)}
      />

      <Suspense fallback={null}>
        {leaderboardOpen ? (
          <LeaderboardModal
            key={progress.cardUserName || session?.user.displayName || 'guest'}
            open={leaderboardOpen}
            entries={leaderboardEntries}
            totalStages={STAGES.length}
            isLocalMock={apiClient.mode === 'local-mock'}
            isGuest={isGuest}
            currentDisplayName={
              progress.cardUserName || session?.user.displayName || ''
            }
            onUpdateDisplayName={handleUpdateDisplayName}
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
      </Suspense>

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
