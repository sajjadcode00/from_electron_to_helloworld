import { useEffect, useState } from 'react'
import { assemble } from '../../engine/assembler.ts'
import {
  STAGE7_ADD_RAM_SOURCE,
  createCpuState,
  stepCpu,
  type CpuState,
  type CpuTrace,
} from '../../engine/cpu.ts'
import { playClick, playStepTick } from '../../state/sound.ts'
import { SegmentedTabs, type SegmentedTabItem } from '../ui/SegmentedTabs.tsx'
import { TactileButton } from '../ui/TactileButton.tsx'
import { CpuArchitectureView } from './CpuArchitectureView.tsx'

type CpuSpeed = 'slow' | 'normal' | 'fast'

interface Stage7CpuLabProps {
  readonly isCompleted: boolean
  readonly onMission: (missionId: string) => void
  readonly onComplete: () => void
}

const SPEED_MS: Readonly<Record<CpuSpeed, number>> = {
  slow: 650,
  normal: 260,
  fast: 85,
}

const SPEED_TABS: readonly SegmentedTabItem<CpuSpeed>[] = [
  { id: 'slow', label: 'آهسته' },
  { id: 'normal', label: 'عادی' },
  { id: 'fast', label: 'سریع' },
]

function buildStage7InitialState(ram0: number, ram1: number): CpuState {
  const assembled = assemble(STAGE7_ADD_RAM_SOURCE)
  if (!assembled.ok) {
    throw new Error('Stage 7 demo assembly failed unexpectedly.')
  }
  const ram = [...assembled.initialRam]
  ram[0] = ram0 & 0xff
  ram[1] = ram1 & 0xff
  return createCpuState({
    instructions: assembled.instructions,
    initialRam: ram,
  })
}

export function Stage7CpuLab({
  isCompleted,
  onMission,
  onComplete,
}: Stage7CpuLabProps) {
  const [ram0Input, setRam0Input] = useState(5)
  const [ram1Input, setRam1Input] = useState(7)
  const [cpuState, setCpuState] = useState<CpuState>(() =>
    buildStage7InitialState(5, 7),
  )
  const [lastTrace, setLastTrace] = useState<CpuTrace | null>(null)
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState<CpuSpeed>('normal')
  const [manualSteps, setManualSteps] = useState(0)

  const handleReset = (nextRam0 = ram0Input, nextRam1 = ram1Input) => {
    setRunning(false)
    setCpuState(buildStage7InitialState(nextRam0, nextRam1))
    setLastTrace(null)
  }

  const handleStep = () => {
    if (cpuState.halted) {
      return
    }
    const { nextState, trace } = stepCpu(cpuState)
    setCpuState(nextState)
    setLastTrace(trace)
    setManualSteps((c) => c + 1)
    playStepTick()
  }

  useEffect(() => {
    if (!running || cpuState.halted) {
      return
    }
    const timer = window.setTimeout(() => {
      const { nextState, trace } = stepCpu(cpuState)
      setCpuState(nextState)
      setLastTrace(trace)
      if (nextState.halted) {
        setRunning(false)
      }
      playStepTick()
    }, SPEED_MS[speed])

    return () => window.clearTimeout(timer)
  }, [running, cpuState, speed])

  useEffect(() => {
    if (manualSteps >= 2) onMission('cpu-step-2')
    if (cpuState.halted) onMission('cpu-halt')
    if (cpuState.outputBytes.length > 0) onMission('cpu-output')

    if (
      manualSteps >= 2 &&
      cpuState.halted &&
      cpuState.outputBytes.length > 0 &&
      !isCompleted
    ) {
      onComplete()
    }
  }, [
    manualSteps,
    cpuState.halted,
    cpuState.outputBytes.length,
    isCompleted,
    onMission,
    onComplete,
  ])

  const handleEditRamByte = (addr: number, val: number) => {
    if (addr === 0) {
      setRam0Input(val)
      handleReset(val, ram1Input)
    } else if (addr === 1) {
      setRam1Input(val)
      handleReset(ram0Input, val)
    }
  }

  return (
    <section
      aria-label="آزمایشگاه مرحلهٔ هفتم: مینی‌پردازندهٔ ۸ بیتی"
      className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A] text-slate-100 shadow-sm"
    >
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#131C2E] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <TactileButton
            disabled={cpuState.halted || running}
            onClick={handleStep}
            className="rounded-xl bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-40"
          >
            قدم بعدی (Step)
          </TactileButton>

          <TactileButton
            disabled={cpuState.halted}
            onClick={() => {
              playClick()
              setRunning((p) => !p)
            }}
            className={`rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-40 ${
              running
                ? 'bg-amber-600 hover:bg-amber-500'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {running ? 'توقف (Pause)' : 'اجرا (Run)'}
          </TactileButton>

          <TactileButton
            onClick={() => handleReset()}
            className="rounded-xl border border-slate-600 bg-[#0B1220] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-slate-400"
          >
            ریست (Reset)
          </TactileButton>
        </div>

        <div className="w-full sm:w-56">
          <SegmentedTabs
            ariaLabel="سرعت اجرای پردازنده"
            items={SPEED_TABS}
            value={speed}
            onChange={setSpeed}
            pillClassName="bg-amber-600"
          />
        </div>
      </div>

      <div className="space-y-4 p-5 lg:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#131C2E] px-4 py-2.5 text-xs text-slate-300">
          <span>
            می‌توانید خانه‌های{' '}
            <span dir="ltr" className="font-mono text-amber-300">
              RAM[0]
            </span>{' '}
            و{' '}
            <span dir="ltr" className="font-mono text-amber-300">
              RAM[1]
            </span>{' '}
            را مستقیماً تغییر دهید تا پردازنده عددهای خودتان را جمع بزند!
          </span>
          <span className="text-[11px] text-slate-400">
            نکتهٔ ISA آموزشی: دستورهای بارگذاری (LDI/MOV/LD/LDIX) پرچم Zero را
            به‌روز می‌کنند (در پردازنده‌های واقعی مثل x86 دستور MOV پرچم‌ها را تغییر
            نمی‌دهد).
          </span>
        </div>

        <CpuArchitectureView
          state={cpuState}
          lastTrace={lastTrace}
          editableRamIndices={[0, 1]}
          onChangeRamByte={handleEditRamByte}
        />
      </div>
    </section>
  )
}
