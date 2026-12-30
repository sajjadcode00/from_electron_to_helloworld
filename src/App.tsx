import { useCallback, useEffect, useState } from 'react'
import { BrandLogos } from './components/BrandLogos.tsx'
import { CompletionCardModal } from './components/CompletionCardModal.tsx'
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
  loadProgress,
  markMissionCompletedInProgress,
  markStageCompletedInProgress,
  resetProgressStorage,
  saveProgress,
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

const STAGE_MISSION_TEMPLATES: Readonly<
  Record<number, readonly { readonly id: string; readonly labelFa: string }[]>
> = {
  1: [
    { id: 'close-switch', labelFa: 'بستن کلید مدار' },
    { id: 'optimal-5v', labelFa: 'تنظیم 5 V و جریان بهینه (2–20 mA)' },
  ],
  2: [
    { id: 'switch-on', labelFa: 'روشن کردن کلید در حالت Switch' },
    { id: 'inverter-mode', labelFa: 'تغییر به حالت معکوس‌گر (NOT)' },
    { id: 'both-inversions', labelFa: 'آزمایش هر دو تبدیل 0→1 و 1→0' },
  ],
  3: [
    { id: 'nand-not', labelFa: 'ساخت NOT فقط با NAND' },
    { id: 'nand-and', labelFa: 'ساخت AND فقط با NAND' },
    { id: 'nand-or', labelFa: 'ساخت OR فقط با NAND' },
  ],
  4: [
    { id: 'half-carry', labelFa: 'دیدن Carry = 1 در نیم‌جمع‌کننده' },
    { id: 'full-111', labelFa: 'آزمایش 1 + 1 + 1 در تمام‌جمع‌کننده' },
    { id: 'ripple-cout', labelFa: 'ایجاد سرریز Cout = 1 در جمع‌کنندهٔ ۴ بیتی' },
  ],
  5: [
    { id: 'sr-set-reset', labelFa: 'آزمایش Set و Reset در لچ SR' },
    { id: 'sr-forbidden', labelFa: 'مشاهدهٔ حالت ممنوع S=1, R=1' },
    { id: 'edge-latch', labelFa: 'ثبت داده در لبهٔ کلاک ↑ (D-FF یا ثبات)' },
  ],
  6: [
    { id: 'alu-add-carry', labelFa: 'سرریز ADD با CARRY = 1 (مثل 255 + 1)' },
    { id: 'alu-logic', labelFa: 'اجرای عملیات منطقی (AND / OR / XOR)' },
    { id: 'alu-zero', labelFa: 'فعال شدن پرچم ZERO = 1' },
  ],
  7: [
    { id: 'cpu-step-2', labelFa: 'اجرای دستی حداقل ۲ گام (Step)' },
    { id: 'cpu-output', labelFa: 'چاپ نتیجهٔ جمع روی کنسول خروجی' },
    { id: 'cpu-halt', labelFa: 'رسیدن به دستور توقف (HLT)' },
  ],
  8: [
    { id: 'assemble-run', labelFa: 'اسمبل و اجرای کد روی پردازنده' },
    { id: 'print-hello-world', labelFa: 'چاپ کامل «HELLO WORLD» و توقف HLT' },
    { id: 'code-golf', labelFa: 'چالش اختیاری گلفِ کد (IEEE)' },
  ],
}

export function App() {
  const [progress, setProgress] = useState<PersistedProgress>(() =>
    loadProgress(),
  )
  const [selectedOrder, setSelectedOrder] = useState<number | null>(null)
  const [cardModalOpen, setCardModalOpen] = useState(false)

  useEffect(() => {
    setSoundEnabledState(progress.soundEnabled)
  }, [progress.soundEnabled])

  const currentStage =
    selectedOrder !== null
      ? (STAGES.find((s) => s.order === selectedOrder) ?? null)
      : null

  const updateProgress = useCallback(
    (updater: (prev: PersistedProgress) => PersistedProgress) => {
      setProgress((prev) => {
        const next = updater(prev)
        saveProgress(next)
        return next
      })
    },
    [],
  )

  const handleSelectStage = useCallback(
    (order: number) => {
      const target = STAGES.find((s) => s.order === order)
      if (!target) {
        return
      }
      setSelectedOrder(order)
      updateProgress((prev) => ({ ...prev, activeStageId: target.id }))
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' })
      }
    },
    [updateProgress],
  )

  const handleBackToMap = useCallback(() => {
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
        saveProgress(next)
        return next
      })
    },
    [],
  )

  const handleCompleteStage = useCallback((stageId: string) => {
    setProgress((prev) => {
      if (prev.completedStageIds.includes(stageId)) {
        return prev
      }
      playStageComplete()
      const next = markStageCompletedInProgress(prev, stageId)
      saveProgress(next)
      return next
    })
  }, [])

  const handleRecordCodeGolf = useCallback(
    (record: CodeGolfRecord) => {
      updateProgress((prev) => updateBestCodeGolfInProgress(prev, record))
    },
    [updateProgress],
  )

  const handleToggleSound = useCallback(() => {
    setProgress((prev) => {
      const nextEnabled = !prev.soundEnabled
      setSoundEnabledState(nextEnabled)
      if (nextEnabled) {
        playClick()
      }
      const next: PersistedProgress = { ...prev, soundEnabled: nextEnabled }
      saveProgress(next)
      return next
    })
  }, [])

  const handleResetProgress = useCallback(() => {
    const cleared = resetProgressStorage()
    setProgress(cleared)
    setSelectedOrder(null)
  }, [])

  const completedCount = STAGES.filter((s) =>
    progress.completedStageIds.includes(s.id),
  ).length

  const currentMissions: readonly StageMissionItem[] = currentStage
    ? (STAGE_MISSION_TEMPLATES[currentStage.order] ?? []).map((m) => ({
        id: m.id,
        labelFa: m.labelFa,
        done: (progress.missionsByStage[currentStage.id] ?? []).includes(m.id),
      }))
    : []

  const renderWorkbench = (stageOrder: number, stageId: string) => {
    const isCompleted = progress.completedStageIds.includes(stageId)
    const onComplete = () => handleCompleteStage(stageId)
    const onMission = (missionId: string) =>
      handleMissionComplete(stageId, missionId)

    switch (stageOrder) {
      case 1:
        return (
          <Stage1CircuitLab
            isCompleted={isCompleted}
            onMission={onMission}
            onComplete={onComplete}
          />
        )
      case 2:
        return (
          <Stage2TransistorLab
            isCompleted={isCompleted}
            onMission={onMission}
            onComplete={onComplete}
          />
        )
      case 3:
        return (
          <Stage3GatesLab
            isCompleted={isCompleted}
            onMission={onMission}
            onComplete={onComplete}
          />
        )
      case 4:
        return (
          <Stage4AdderLab
            isCompleted={isCompleted}
            onMission={onMission}
            onComplete={onComplete}
          />
        )
      case 5:
        return (
          <Stage5MemoryLab
            isCompleted={isCompleted}
            onMission={onMission}
            onComplete={onComplete}
          />
        )
      case 6:
        return (
          <Stage6AluLab
            isCompleted={isCompleted}
            onMission={onMission}
            onComplete={onComplete}
          />
        )
      case 7:
        return (
          <Stage7CpuLab
            isCompleted={isCompleted}
            onMission={onMission}
            onComplete={onComplete}
          />
        )
      case 8:
        return (
          <Stage8HelloWorldLab
            isCompleted={isCompleted}
            codeGolfBest={progress.codeGolfBest}
            onMission={onMission}
            onComplete={onComplete}
            onRecordCodeGolf={handleRecordCodeGolf}
            onOpenCompletionCard={() => setCardModalOpen(true)}
          />
        )
      default:
        return null
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F7F5EE] text-[#0F172A]">
      <TopHud
        completedCount={completedCount}
        totalStages={STAGES.length}
        soundEnabled={progress.soundEnabled}
        inStageView={currentStage !== null}
        onToggleSound={handleToggleSound}
        onGoHome={handleBackToMap}
      />

      <main className="flex-1">
        {currentStage ? (
          <StageLayout
            key={currentStage.id}
            stage={currentStage}
            totalStages={STAGES.length}
            isCompleted={progress.completedStageIds.includes(currentStage.id)}
            missions={currentMissions}
            onBackToMap={handleBackToMap}
            onNavigateStage={handleSelectStage}
          >
            {renderWorkbench(currentStage.order, currentStage.id)}
          </StageLayout>
        ) : (
          <JourneyMap
            stages={STAGES}
            completedStageIds={progress.completedStageIds}
            activeStageId={progress.activeStageId}
            onSelectStage={handleSelectStage}
            onOpenCompletionCard={() => setCardModalOpen(true)}
            onResetProgress={handleResetProgress}
          />
        )}
      </main>

      <CompletionCardModal
        open={cardModalOpen}
        stages={STAGES}
        completedStageIds={progress.completedStageIds}
        codeGolfBest={progress.codeGolfBest}
        userName={progress.cardUserName}
        onChangeUserName={(name) =>
          updateProgress((prev) => ({ ...prev, cardUserName: name }))
        }
        onClose={() => setCardModalOpen(false)}
      />

      {/* Footer Branding: IEEE logo + joint cultural & IEEE attribution */}
      <footer className="mt-10 border-t border-[#E2DEC9] bg-white/80 px-4 py-4 sm:px-6">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-2.5 text-center sm:flex-row sm:gap-3 sm:text-right">
          <BrandLogos variant="footer" compact />
          <div className="flex flex-col items-center gap-1.5 text-xs sm:flex-row sm:gap-3 sm:text-sm">
            <span className="font-bold text-[#0F172A]">انجمن علمی IEEE</span>
            <span
              aria-hidden="true"
              className="hidden h-4 w-px bg-slate-300/70 sm:inline-block"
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
