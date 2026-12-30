import { useEffect, useState } from 'react'
import { assemble, type AssemblerError } from '../../engine/assembler.ts'
import {
  STAGE8_BUGGY_STARTER_SOURCE,
  STAGE8_CODE_GOLF_CHALLENGE,
  createCpuState,
  stepCpu,
  type CpuState,
  type CpuTrace,
} from '../../engine/cpu.ts'
import type { CodeGolfRecord } from '../../state/progress.ts'
import { playClick, playStepTick } from '../../state/sound.ts'
import { SegmentedTabs, type SegmentedTabItem } from '../ui/SegmentedTabs.tsx'
import { TactileButton } from '../ui/TactileButton.tsx'
import { CpuArchitectureView } from './CpuArchitectureView.tsx'

type Stage8Mode = 'hello' | 'golf'

interface Stage8HelloWorldLabProps {
  readonly isCompleted: boolean
  readonly codeGolfBest: CodeGolfRecord | null
  readonly onMission: (missionId: string) => void
  readonly onMistake: () => void
  readonly onComplete: (options?: {
    readonly precisionAchieved?: boolean
    readonly codeGolfBonus?: boolean
    readonly payload?: unknown
  }) => void
  readonly onRecordCodeGolf: (record: CodeGolfRecord) => void
  readonly onOpenCompletionCard: () => void
}

const STAGE8_TABS: readonly SegmentedTabItem<Stage8Mode>[] = [
  { id: 'hello', label: 'مأموریت اصلی: HELLO WORLD' },
  { id: 'golf', label: 'چالش گلفِ کد (Code Golf)' },
]

const GOLF_STARTER_SOURCE = `; چالش Code Golf: عبارت "IEEE" را در حداکثر ۷ دستور و ۲۴ سیکل چاپ کنید!
.data 24, "IEEE", 0
LDI R0, 24
LOOP:
  LDIX R1, [R0]
  JZ DONE
  OUT R1
  ADDI R0, 1
  JMP LOOP
DONE:
  HLT`

const MAX_RUN_CYCLES = 200

function buildCpuFromSource(source: string): {
  readonly ok: boolean
  readonly errors: readonly AssemblerError[]
  readonly state: CpuState | null
} {
  const assembled = assemble(source)
  if (!assembled.ok) {
    return { ok: false, errors: assembled.errors, state: null }
  }
  return {
    ok: true,
    errors: [],
    state: createCpuState({
      instructions: assembled.instructions,
      initialRam: assembled.initialRam,
    }),
  }
}

export function Stage8HelloWorldLab({
  isCompleted,
  codeGolfBest,
  onMission,
  onMistake,
  onComplete,
  onRecordCodeGolf,
  onOpenCompletionCard,
}: Stage8HelloWorldLabProps) {
  const [mode, setMode] = useState<Stage8Mode>('hello')
  const [helloSource, setHelloSource] = useState(STAGE8_BUGGY_STARTER_SOURCE)
  const [golfSource, setGolfSource] = useState(GOLF_STARTER_SOURCE)
  const [customBanner, setCustomBanner] = useState('HELLO WORLD')

  const activeSource = mode === 'hello' ? helloSource : golfSource

  const [cpuState, setCpuState] = useState<CpuState>(() => {
    const built = buildCpuFromSource(STAGE8_BUGGY_STARTER_SOURCE)
    if (!built.state) {
      throw new Error('Failed to assemble Stage 8 preset.')
    }
    return built.state
  })
  const [asmErrors, setAsmErrors] = useState<readonly AssemblerError[]>([])
  const [lastTrace, setLastTrace] = useState<CpuTrace | null>(null)
  const [running, setRunning] = useState(false)
  const [maxCyclesHit, setMaxCyclesHit] = useState(false)

  const golfPassedNow =
    mode === 'golf' &&
    cpuState.halted &&
    cpuState.outputText === STAGE8_CODE_GOLF_CHALLENGE.targetText &&
    cpuState.instructions.length <=
      STAGE8_CODE_GOLF_CHALLENGE.maxInstructions &&
    cpuState.cycles <= STAGE8_CODE_GOLF_CHALLENGE.maxCycles

  const assembleAndLoad = (sourceToLoad: string) => {
    setRunning(false)
    setMaxCyclesHit(false)
    setLastTrace(null)
    const res = buildCpuFromSource(sourceToLoad)
    if (!res.ok || !res.state) {
      setAsmErrors(res.errors)
      onMistake()
      return false
    }
    setAsmErrors([])
    setCpuState(res.state)
    return true
  }

  const handleModeSwitch = (nextMode: Stage8Mode) => {
    setMode(nextMode)
    assembleAndLoad(
      nextMode === 'hello' ? helloSource : golfSource,
    )
  }

  const handleSourceChange = (nextText: string) => {
    if (mode === 'hello') {
      setHelloSource(nextText)
    } else {
      setGolfSource(nextText)
    }
    setRunning(false)
    setMaxCyclesHit(false)
  }

  const handleApplyCustomBanner = (rawText: string) => {
    const asciiClean = rawText
      .replace(/[^\x20-\x7E]/g, '')
      .replace(/"/g, '')
      .slice(0, 15)
    setCustomBanner(asciiClean)
    const updated = helloSource.replace(
      /\.data\s+16,\s*"[^"]*",\s*0/,
      `.data 16, "${asciiClean}", 0`,
    )
    setHelloSource(updated)
    assembleAndLoad(updated)
  }

  const handleStep = () => {
    const loaded =
      asmErrors.length > 0 || cpuState.cycles === 0
        ? assembleAndLoad(activeSource)
        : true
    if (!loaded) {
      return
    }
    if (cpuState.halted) {
      return
    }
    if (cpuState.cycles >= MAX_RUN_CYCLES) {
      setMaxCyclesHit(true)
      setRunning(false)
      return
    }
    const { nextState, trace } = stepCpu(cpuState)
    setCpuState(nextState)
    setLastTrace(trace)
    playStepTick()
  }

  const handleToggleRun = () => {
    playClick()
    if (running) {
      setRunning(false)
      return
    }
    if (cpuState.cycles === 0 || cpuState.halted || asmErrors.length > 0) {
      const ok = assembleAndLoad(activeSource)
      if (!ok) {
        return
      }
    }
    setMaxCyclesHit(false)
    setRunning(true)
  }

  useEffect(() => {
    if (!running || cpuState.halted) {
      return
    }

    const timer = window.setTimeout(() => {
      if (cpuState.cycles >= MAX_RUN_CYCLES) {
        setRunning(false)
        setMaxCyclesHit(true)
        onMistake()
        return
      }
      const { nextState, trace } = stepCpu(cpuState)
      setCpuState(nextState)
      setLastTrace(trace)
      if (nextState.halted) {
        setRunning(false)
      } else if (nextState.cycles >= MAX_RUN_CYCLES) {
        setRunning(false)
        setMaxCyclesHit(true)
        onMistake()
      }
      playStepTick()
    }, 60)

    return () => window.clearTimeout(timer)
  }, [running, cpuState, onMistake])

  useEffect(() => {
    if (cpuState.cycles > 0) {
      onMission('assemble-run')
    }
    if (
      mode === 'hello' &&
      cpuState.halted &&
      cpuState.outputText === 'HELLO WORLD'
    ) {
      onMission('print-hello-world')
      if (!isCompleted) {
        onComplete({
          precisionAchieved: true,
          codeGolfBonus: codeGolfBest !== null,
          payload: {
            assemblySource: helloSource,
            ...(codeGolfBest ? { golfSource } : {}),
          },
        })
      }
    }
    if (golfPassedNow) {
      onMission('code-golf')
      onRecordCodeGolf({
        instructions: cpuState.instructions.length,
        cycles: cpuState.cycles,
      })
      if (isCompleted) {
        onComplete({
          precisionAchieved: true,
          codeGolfBonus: true,
          payload: {
            assemblySource: helloSource,
            golfSource,
          },
        })
      }
    }
  }, [
    mode,
    helloSource,
    golfSource,
    cpuState.cycles,
    cpuState.halted,
    cpuState.outputText,
    cpuState.instructions.length,
    golfPassedNow,
    codeGolfBest,
    isCompleted,
    onMission,
    onComplete,
    onRecordCodeGolf,
  ])

  const lineCount = activeSource.split(/\r?\n/).length

  return (
    <section
      aria-label="آزمایشگاه مرحلهٔ هشتم: اسمبلی و چاپ HELLO WORLD"
      className="overflow-hidden rounded-2xl border border-[#1E293B] bg-[#0B1220] text-slate-100 shadow-sm"
    >
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] bg-[#0F172A] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-emerald-400"
          />
          <h2 className="text-sm font-bold text-white sm:text-base">
            آزمایشگاه نهایی اسمبلی و خروجی متنی
          </h2>
        </div>

        <div className="w-full sm:w-96">
          <SegmentedTabs
            ariaLabel="انتخاب مأموریت مرحلهٔ هشتم"
            items={STAGE8_TABS}
            value={mode}
            onChange={handleModeSwitch}
            pillClassName={mode === 'golf' ? 'bg-amber-600' : 'bg-[#00629B]'}
          />
        </div>
      </div>

      {/* Controls & Unlock Card Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] bg-[#0B1220] px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <TactileButton
            onClick={() => assembleAndLoad(activeSource)}
            className="min-h-11 rounded-lg border border-[#38BDF8]/40 bg-[#00629B]/35 px-3.5 py-2 text-xs font-bold text-sky-200 hover:bg-[#00629B]/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            اسمبل کردن (Assemble)
          </TactileButton>
          <TactileButton
            disabled={running || cpuState.halted}
            onClick={handleStep}
            className="min-h-11 rounded-lg bg-[#00629B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#004E7C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] disabled:opacity-40"
          >
            قدم بعدی (Step)
          </TactileButton>
          <TactileButton
            onClick={handleToggleRun}
            className={`min-h-11 rounded-lg px-4 py-2 text-xs font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
              running
                ? 'bg-amber-600 hover:bg-amber-500'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {running ? 'توقف' : 'اجرای برنامه (Run)'}
          </TactileButton>
          <TactileButton
            onClick={() => {
              if (mode === 'hello') {
                setCustomBanner('HELLO WORLD')
                setHelloSource(STAGE8_BUGGY_STARTER_SOURCE)
                assembleAndLoad(STAGE8_BUGGY_STARTER_SOURCE)
              } else {
                setGolfSource(GOLF_STARTER_SOURCE)
                assembleAndLoad(GOLF_STARTER_SOURCE)
              }
            }}
            className="min-h-11 rounded-lg border border-[#1E293B] bg-[#0F172A] px-3 py-2 text-xs text-slate-300 hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            بازگردانی کد پیش‌فرض
          </TactileButton>
        </div>

        {isCompleted ? (
          <TactileButton
            onClick={onOpenCompletionCard}
            className="min-h-11 rounded-lg bg-[#00629B] px-4 py-2 text-xs font-bold text-white hover:bg-[#004E7C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            دریافت کارت اتمام مأموریت
          </TactileButton>
        ) : null}
      </div>

      <div className="space-y-4 p-4 sm:p-5 lg:p-6">
        {/* Mode Specific Helpers */}
        {mode === 'hello' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0F172A] px-4 py-3 text-xs">
            <span>
              متن داخل{' '}
              <span dir="ltr" className="font-mono text-amber-300">
                RAM[16..]
              </span>{' '}
              (برای تکمیل مأموریت اصلی، دقیقاً{' '}
              <span dir="ltr" className="font-mono font-bold text-emerald-300">
                HELLO WORLD
              </span>{' '}
              را اجرا کنید):
            </span>
            <input
              type="text"
              dir="ltr"
              spellCheck={false}
              value={customBanner}
              aria-label="متن ASCII داخل RAM"
              onChange={(e) => handleApplyCustomBanner(e.target.value)}
              className="min-h-11 w-52 rounded-lg border border-[#1E293B] bg-[#0B1220] px-3 py-1.5 font-mono text-xs font-bold text-emerald-300 focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
            />
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-950/25 px-4 py-3 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-amber-200">
                چالش گلفِ کد: چاپ{' '}
                <span dir="ltr" className="font-mono">
                  &quot;{STAGE8_CODE_GOLF_CHALLENGE.targetText}&quot;
                </span>{' '}
                با حداکثر{' '}
                <span dir="ltr" className="font-mono">
                  {STAGE8_CODE_GOLF_CHALLENGE.maxInstructions}
                </span>{' '}
                دستور و{' '}
                <span dir="ltr" className="font-mono">
                  {STAGE8_CODE_GOLF_CHALLENGE.maxCycles}
                </span>{' '}
                سیکل
              </div>
              {codeGolfBest ? (
                <div className="text-emerald-300">
                  بهترین رکورد شما:{' '}
                  <span dir="ltr" className="font-mono font-bold">
                    {codeGolfBest.instructions} instructions /{' '}
                    {codeGolfBest.cycles} cycles
                  </span>
                </div>
              ) : null}
            </div>
            {golfPassedNow || codeGolfBest ? (
              <span className="animate-value-pop rounded-full border border-amber-400/70 bg-amber-500/20 px-3 py-1 font-bold text-amber-200">
                ★ نشان ویژه: استاد بهینه‌سازی
              </span>
            ) : null}
          </div>
        )}

        {/* Line-numbered Assembly Editor */}
        <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span>ویرایشگر اسمبلی (Assembly Editor)</span>
            <span dir="ltr" className="font-mono text-slate-400 tabular-nums">
              {lineCount} lines
            </span>
          </div>

          <div
            dir="ltr"
            className="flex overflow-hidden rounded-lg border border-[#1E293B] bg-[#050A14] focus-within:ring-2 focus-within:ring-[#38BDF8]"
          >
            <div
              aria-hidden="true"
              className="select-none border-r border-[#1E293B] bg-[#0B1220] px-2.5 py-2.5 text-right font-mono text-xs leading-6 text-slate-500 tabular-nums"
            >
              {Array.from({ length: lineCount }, (_, idx) => (
                <div key={idx}>{idx + 1}</div>
              ))}
            </div>
            <textarea
              dir="ltr"
              spellCheck={false}
              aria-label="کد اسمبلی پردازنده"
              value={activeSource}
              onChange={(e) => handleSourceChange(e.target.value)}
              rows={Math.max(8, lineCount)}
              className="w-full resize-y bg-transparent px-3 py-2.5 font-mono text-xs leading-6 text-emerald-200 focus:outline-none"
            />
          </div>

          {asmErrors.length > 0 ? (
            <ul
              role="alert"
              className="mt-3 space-y-1 rounded-lg border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-100"
            >
              {asmErrors.map((err, idx) => (
                <li key={idx} dir="ltr" className="font-mono">
                  Line {err.line}: {err.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {/* Live CPU Architecture & Console Output */}
        <CpuArchitectureView
          state={cpuState}
          lastTrace={lastTrace}
          maxCyclesWarning={maxCyclesHit}
        />
      </div>
    </section>
  )
}
