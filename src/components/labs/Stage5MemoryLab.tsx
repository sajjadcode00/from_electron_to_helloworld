import { useEffect, useState } from 'react'
import type { Bit } from '../../engine/index.ts'
import {
  stepDFlipFlop,
  stepRegister8Bit,
  stepSRLatch,
  type DFlipFlopState,
  type Register8BitState,
} from '../../engine/memory.ts'
import { playClick, playForbiddenBuzz, playWireSnap } from '../../state/sound.ts'
import { SegmentedTabs, type SegmentedTabItem } from '../ui/SegmentedTabs.tsx'
import { TactileButton } from '../ui/TactileButton.tsx'

type MemoryTab = 'sr' | 'dff' | 'reg8'

interface Stage5MemoryLabProps {
  readonly isCompleted: boolean
  readonly onMission: (missionId: string) => void
  readonly onComplete: () => void
}

interface WaveformSample {
  readonly clk: Bit
  readonly d: Bit
  readonly q: Bit
}

const MEMORY_TABS: readonly SegmentedTabItem<MemoryTab>[] = [
  { id: 'sr', label: 'لچ SR (SR Latch)' },
  { id: 'dff', label: 'فلیپ‌فلاپ D' },
  { id: 'reg8', label: 'ثبات ۸ بیتی' },
]

const BYTE_PRESETS: readonly { readonly label: string; readonly value: number }[] = [
  { label: "0x48 ('H')", value: 0x48 },
  { label: '0x2A (42)', value: 0x2a },
  { label: '0xFF (255)', value: 0xff },
  { label: '0x00 (0)', value: 0x00 },
]

export function Stage5MemoryLab({
  isCompleted,
  onMission,
  onComplete,
}: Stage5MemoryLabProps) {
  const [tab, setTab] = useState<MemoryTab>('sr')

  // SR Latch state
  const [srS, setSrS] = useState<Bit>(0)
  const [srR, setSrR] = useState<Bit>(0)
  const [srPrevQ, setSrPrevQ] = useState<Bit>(0)
  const [seenSet, setSeenSet] = useState(false)
  const [seenReset, setSeenReset] = useState(false)
  const [seenForbidden, setSeenForbidden] = useState(false)

  const srResult = stepSRLatch(srPrevQ, srS, srR)

  // D Flip-Flop state + 8-tick waveform strip
  const [dffInputD, setDffInputD] = useState<Bit>(1)
  const [dffState, setDffState] = useState<DFlipFlopState>({ q: 0, prevClk: 0 })
  const [dffEventText, setDffEventText] = useState<string>(
    'آماده — پالس کلاک ↑ بزنید تا D ذخیره شود.',
  )
  const [waveform, setWaveform] = useState<readonly WaveformSample[]>([
    { clk: 0, d: 0, q: 0 },
    { clk: 0, d: 1, q: 0 },
  ])
  const [seenEdgeLatch, setSeenEdgeLatch] = useState(false)

  // 8-Bit Register state
  const [regInput, setRegInput] = useState(0x48)
  const [regWe, setRegWe] = useState<Bit>(1)
  const [regState, setRegState] = useState<Register8BitState>({
    value: 0,
    prevClk: 0,
  })
  const [regEventText, setRegEventText] = useState<string>(
    'Write Enable فعال است؛ پالس CLK ↑ بزنید.',
  )

  const handleSrToggle = (which: 'S' | 'R') => {
    const nextS: Bit = which === 'S' ? (srS === 1 ? 0 : 1) : srS
    const nextR: Bit = which === 'R' ? (srR === 1 ? 0 : 1) : srR
    const nextRes = stepSRLatch(srResult.q, nextS, nextR)

    if (nextRes.status === 'invalid_forbidden') {
      playForbiddenBuzz()
      setSeenForbidden(true)
    } else {
      playClick()
    }

    if (nextRes.status === 'set') setSeenSet(true)
    if (nextRes.status === 'reset') setSeenReset(true)

    setSrPrevQ(srResult.q)
    setSrS(nextS)
    setSrR(nextR)
  }

  const pushWaveform = (sample: WaveformSample) => {
    setWaveform((prev) => [...prev.slice(-7), sample])
  }

  const handleDffToggleD = () => {
    const nextD: Bit = dffInputD === 1 ? 0 : 1
    setDffInputD(nextD)
    pushWaveform({ clk: 0, d: nextD, q: dffState.q })
    setDffEventText(
      `ورودی D=${nextD} تغییر کرد، اما تا لبهٔ بالاروندهٔ کلاک Q ثابت (${dffState.q}) می‌ماند!`,
    )
  }

  const handleDffClockPulse = () => {
    const rising = stepDFlipFlop(
      { q: dffState.q, prevClk: 0 },
      dffInputD,
      1,
      0,
    )
    const falling = stepDFlipFlop(rising.nextState, dffInputD, 0, 0)
    setDffState(falling.nextState)
    pushWaveform({ clk: 1, d: dffInputD, q: rising.nextState.q })
    setSeenEdgeLatch(true)
    playWireSnap()
    setDffEventText(
      `لبهٔ بالارونده (0 → 1): مقدار D=${dffInputD} در Q=${rising.nextState.q} قفل شد.`,
    )
  }

  const handleDffReset = () => {
    const resetRes = stepDFlipFlop(dffState, dffInputD, 0, 1, 'async')
    setDffState(resetRes.nextState)
    pushWaveform({ clk: 0, d: dffInputD, q: 0 })
    setDffEventText('Reset ناهمزمان فعال شد: Q = 0.')
  }

  const handleRegClockPulse = () => {
    const rising = stepRegister8Bit(
      { value: regState.value, prevClk: 0 },
      regInput,
      regWe,
      1,
      0,
    )
    const falling = stepRegister8Bit(
      rising.nextState,
      regInput,
      regWe,
      0,
      0,
    )
    setRegState(falling.nextState)
    if (rising.event === 'loaded') {
      setSeenEdgeLatch(true)
      playWireSnap()
      setRegEventText(
        `WE=1 در لبهٔ CLK ↑: بایت 0x${rising.nextState.value
          .toString(16)
          .toUpperCase()
          .padStart(2, '0')} در رجیستر ذخیره شد.`,
      )
    } else {
      playClick()
      setRegEventText('WE=0 است؛ لبهٔ کلاک مقدار قبلی رجیستر را دست‌نخورده نگه داشت.')
    }
  }

  const handleRegReset = () => {
    const res = stepRegister8Bit(regState, regInput, regWe, 0, 1, 'async')
    setRegState(res.nextState)
    setRegEventText('Reset: تمام ۸ بیت ثبات پاک (0x00) شدند.')
  }

  useEffect(() => {
    if (seenSet && seenReset) onMission('sr-set-reset')
    if (seenForbidden) onMission('sr-forbidden')
    if (seenEdgeLatch) onMission('edge-latch')
    if (seenSet && seenReset && seenForbidden && seenEdgeLatch && !isCompleted) {
      onComplete()
    }
  }, [
    seenSet,
    seenReset,
    seenForbidden,
    seenEdgeLatch,
    isCompleted,
    onMission,
    onComplete,
  ])

  const buildWavePath = (pick: (s: WaveformSample) => Bit, yBase: number) => {
    const stepW = 54
    const xStart = 70
    let d = ''
    waveform.forEach((sample, idx) => {
      const x = xStart + idx * stepW
      const y = pick(sample) === 1 ? yBase - 18 : yBase
      if (idx === 0) {
        d += `M ${x} ${y} L ${x + stepW} ${y}`
      } else {
        d += ` L ${x} ${y} L ${x + stepW} ${y}`
      }
    })
    return d
  }

  const regBits = Array.from({ length: 8 }, (_, idx) => {
    const bitPos = 7 - idx
    return ((regInput >> bitPos) & 1) === 1 ? 1 : 0
  })

  const storedBits = Array.from({ length: 8 }, (_, idx) => {
    const bitPos = 7 - idx
    return ((regState.value >> bitPos) & 1) === 1 ? 1 : 0
  })

  return (
    <section
      aria-label="آزمایشگاه مرحلهٔ پنجم: حافظه، لچ و کلاک"
      className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A] text-slate-100 shadow-sm"
    >
      {/* Header & Sliding Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#131C2E] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-cyan-400"
          />
          <h2 className="text-sm font-bold text-white sm:text-base">
            آزمایشگاه حافظه و هم‌زمان‌سازی کلاک
          </h2>
        </div>

        <div className="w-full sm:w-96">
          <SegmentedTabs
            ariaLabel="بخش‌های مدار حافظه"
            items={MEMORY_TABS}
            value={tab}
            onChange={setTab}
            pillClassName="bg-cyan-600"
          />
        </div>
      </div>

      {/* Tab 1: SR Latch */}
      {tab === 'sr' ? (
        <div className="grid gap-6 p-5 lg:grid-cols-[1.3fr_1fr] lg:p-6">
          <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-4">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
              <span>لچ NOR متقاطع (Active-High S &amp; R)</span>
              <span
                dir="ltr"
                className={`font-mono font-bold ${
                  srResult.status === 'invalid_forbidden'
                    ? 'text-rose-400'
                    : 'text-emerald-300'
                }`}
              >
                status: {srResult.status}
              </span>
            </div>

            <svg
              viewBox="0 0 580 250"
              className="h-auto w-full select-none"
              role="img"
              aria-label="شماتیک لچ SR با دو گیت NOR متقاطع"
            >
              {/* Input Wires */}
              <line
                x1="70"
                y1="62"
                x2="195"
                y2="62"
                stroke={srR === 1 ? '#F59E0B' : '#475569'}
                strokeWidth="3.5"
              />
              <line
                x1="70"
                y1="188"
                x2="195"
                y2="188"
                stroke={srS === 1 ? '#10B981' : '#475569'}
                strokeWidth="3.5"
              />

              {/* Cross-coupled feedback paths */}
              <path
                d="M 330 75 L 385 75 L 385 125 L 155 145 L 155 166 L 195 166"
                fill="none"
                stroke={srResult.q === 1 ? '#10B981' : '#475569'}
                strokeWidth="3"
              />
              <path
                d="M 330 175 L 365 175 L 365 110 L 155 100 L 155 84 L 195 84"
                fill="none"
                stroke={srResult.qBar === 1 ? '#22D3EE' : '#475569'}
                strokeWidth="3"
              />

              {/* Output Wires */}
              <line
                x1="330"
                y1="75"
                x2="475"
                y2="75"
                stroke={srResult.q === 1 ? '#10B981' : '#475569'}
                strokeWidth="4"
              />
              <line
                x1="330"
                y1="175"
                x2="475"
                y2="175"
                stroke={srResult.qBar === 1 ? '#22D3EE' : '#475569'}
                strokeWidth="4"
              />

              {/* Top NOR (Reset -> Q) */}
              <rect
                x="195"
                y="45"
                width="125"
                height="58"
                rx="12"
                fill="#131C2E"
                stroke={
                  srResult.status === 'invalid_forbidden'
                    ? '#EF4444'
                    : '#38BDF8'
                }
                strokeWidth="2.5"
              />
              <circle
                cx="326"
                cy="74"
                r="5"
                fill="#131C2E"
                stroke="#38BDF8"
                strokeWidth="2"
              />
              <text
                x="257"
                y="79"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="13"
                fontFamily="monospace"
                fontWeight="bold"
              >
                NOR
              </text>

              {/* Bottom NOR (Set -> Qbar) */}
              <rect
                x="195"
                y="147"
                width="125"
                height="58"
                rx="12"
                fill="#131C2E"
                stroke={
                  srResult.status === 'invalid_forbidden'
                    ? '#EF4444'
                    : '#38BDF8'
                }
                strokeWidth="2.5"
              />
              <circle
                cx="326"
                cy="176"
                r="5"
                fill="#131C2E"
                stroke="#38BDF8"
                strokeWidth="2"
              />
              <text
                x="257"
                y="181"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="13"
                fontFamily="monospace"
                fontWeight="bold"
              >
                NOR
              </text>

              {/* R & S Badges */}
              <text
                x="45"
                y="67"
                textAnchor="middle"
                fill="#F59E0B"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                R={srR}
              </text>
              <text
                x="45"
                y="193"
                textAnchor="middle"
                fill="#34D399"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                S={srS}
              </text>

              {/* Q & Qbar Badges */}
              <rect
                x="475"
                y="53"
                width="74"
                height="44"
                rx="10"
                fill={srResult.q === 1 ? '#064E3B' : '#131C2E'}
                stroke={
                  srResult.status === 'invalid_forbidden'
                    ? '#EF4444'
                    : srResult.q === 1
                      ? '#10B981'
                      : '#64748B'
                }
                strokeWidth="2"
              />
              <text
                x="512"
                y="80"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                Q = {srResult.q}
              </text>

              <rect
                x="475"
                y="153"
                width="74"
                height="44"
                rx="10"
                fill={srResult.qBar === 1 ? '#083344' : '#131C2E'}
                stroke={
                  srResult.status === 'invalid_forbidden'
                    ? '#EF4444'
                    : srResult.qBar === 1
                      ? '#22D3EE'
                      : '#64748B'
                }
                strokeWidth="2"
              />
              <text
                x="512"
                y="180"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                Q̄ = {srResult.qBar}
              </text>
            </svg>
          </div>

          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border border-slate-800 bg-[#131C2E] p-4">
              <div className="text-xs font-bold text-slate-200">
                ورودی‌های S (Set) و R (Reset) را آزمایش کنید:
              </div>
              <div className="flex gap-2.5">
                <TactileButton
                  dir="ltr"
                  aria-pressed={srS === 1}
                  onClick={() => handleSrToggle('S')}
                  className={`flex-1 rounded-xl border py-2.5 font-mono text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                    srS === 1
                      ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                      : 'border-slate-700 bg-[#0B1220] text-slate-300'
                  }`}
                >
                  S = {srS}
                </TactileButton>
                <TactileButton
                  dir="ltr"
                  aria-pressed={srR === 1}
                  onClick={() => handleSrToggle('R')}
                  className={`flex-1 rounded-xl border py-2.5 font-mono text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                    srR === 1
                      ? 'border-amber-400 bg-amber-950 text-amber-200'
                      : 'border-slate-700 bg-[#0B1220] text-slate-300'
                  }`}
                >
                  R = {srR}
                </TactileButton>
              </div>
            </div>

            {srResult.status === 'invalid_forbidden' ? (
              <div
                role="alert"
                className="animate-pulse-warning rounded-xl border border-rose-500/70 bg-rose-950/70 p-4 text-xs leading-6 text-rose-100"
              >
                <strong className="block text-sm text-rose-300">
                  حالت ممنوع (Forbidden State: S=1, R=1)!
                </strong>
                در لچ NOR فعال‌بالا وقتی هم‌زمان هم Set و هم Reset برابر{' '}
                <span dir="ltr" className="font-mono font-bold">
                  1
                </span>{' '}
                شوند، هر دو خروجی{' '}
                <span dir="ltr" className="font-mono font-bold">
                  Q
                </span>{' '}
                و{' '}
                <span dir="ltr" className="font-mono font-bold">
                  Q̄
                </span>{' '}
                به{' '}
                <span dir="ltr" className="font-mono font-bold">
                  0
                </span>{' '}
                سقوط می‌کنند؛ این یعنی قانون مکمل‌بودن{' '}
                <span dir="ltr" className="font-mono font-bold">
                  Q̄ = ¬Q
                </span>{' '}
                نقض شده و هنگام رها کردن هم‌زمان، مسابقه (Race Condition) رخ
                می‌دهد!
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-[#131C2E] p-4 text-xs leading-6 text-slate-300">
                حالت فعلی:{' '}
                <strong className="text-emerald-300">
                  {srResult.status === 'set'
                    ? 'Set (ذخیرهٔ ۱)'
                    : srResult.status === 'reset'
                      ? 'Reset (پاک شدن به ۰)'
                      : 'Hold (نگه‌داشتن آخرین مقدار بدون نیاز به ورودی!)'}
                </strong>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Tab 2: D Flip-Flop */}
      {tab === 'dff' ? (
        <div className="grid gap-6 p-5 lg:grid-cols-[1.35fr_1fr] lg:p-6">
          <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0B1220] p-4">
            <svg
              viewBox="0 0 560 215"
              className="h-auto w-full select-none"
              role="img"
              aria-label="شماتیک فلیپ‌فلاپ D با لبهٔ بالاروندهٔ کلاک"
            >
              <line
                x1="80"
                y1="72"
                x2="205"
                y2="72"
                stroke={dffInputD === 1 ? '#10B981' : '#475569'}
                strokeWidth="4"
              />
              <text
                x="48"
                y="77"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                D={dffInputD}
              </text>

              <line
                x1="80"
                y1="145"
                x2="205"
                y2="145"
                stroke="#F59E0B"
                strokeWidth="3.5"
              />
              <text
                x="48"
                y="150"
                textAnchor="middle"
                fill="#F59E0B"
                fontSize="13"
                fontFamily="monospace"
                fontWeight="bold"
              >
                CLK ↑
              </text>

              <rect
                x="205"
                y="38"
                width="160"
                height="138"
                rx="14"
                fill="#131C2E"
                stroke="#38BDF8"
                strokeWidth="2.5"
              />
              <polygon
                points="205,135 222,145 205,155"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.5"
              />
              <text
                x="285"
                y="96"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="16"
                fontFamily="monospace"
                fontWeight="bold"
              >
                D-FF
              </text>
              <text
                x="285"
                y="118"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="11"
                fontFamily="monospace"
              >
                Rising-Edge Triggered
              </text>

              <line
                x1="365"
                y1="75"
                x2="465"
                y2="75"
                stroke={dffState.q === 1 ? '#10B981' : '#475569'}
                strokeWidth="4"
              />
              <rect
                x="465"
                y="53"
                width="70"
                height="44"
                rx="10"
                fill={dffState.q === 1 ? '#064E3B' : '#131C2E'}
                stroke={dffState.q === 1 ? '#10B981' : '#64748B'}
                strokeWidth="2"
              />
              <text
                x="500"
                y="80"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                Q = {dffState.q}
              </text>
            </svg>

            {/* 8-Tick Mini Timing Diagram */}
            <div className="rounded-xl border border-slate-800 bg-[#131C2E] p-3">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
                <span>نمودار زمانی ۸ تیک اخیر (Timing Diagram)</span>
                <span dir="ltr" className="font-mono text-cyan-300">
                  CLK / D / Q
                </span>
              </div>
              <svg
                viewBox="0 0 520 112"
                className="h-auto w-full select-none"
                role="img"
                aria-label="نمودار زمانی کلاک، ورودی D و خروجی Q"
              >
                <text
                  x="24"
                  y="26"
                  fill="#F59E0B"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  CLK
                </text>
                <path
                  d={buildWavePath((s) => s.clk, 30)}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2.5"
                />

                <text
                  x="24"
                  y="60"
                  fill="#22D3EE"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  D
                </text>
                <path
                  d={buildWavePath((s) => s.d, 64)}
                  fill="none"
                  stroke="#22D3EE"
                  strokeWidth="2.5"
                />

                <text
                  x="24"
                  y="94"
                  fill="#10B981"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  Q
                </text>
                <path
                  d={buildWavePath((s) => s.q, 98)}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2.5"
                />
              </svg>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border border-slate-800 bg-[#131C2E] p-4">
              <TactileButton
                dir="ltr"
                onClick={handleDffToggleD}
                className={`w-full rounded-xl border py-2.5 font-mono text-sm font-bold ${
                  dffInputD === 1
                    ? 'border-cyan-400 bg-cyan-950 text-cyan-200'
                    : 'border-slate-700 bg-[#0B1220] text-slate-300'
                }`}
              >
                Toggle Input D = {dffInputD}
              </TactileButton>

              <TactileButton
                dir="ltr"
                onClick={handleDffClockPulse}
                className="w-full rounded-xl bg-amber-500 py-3 font-mono text-sm font-extrabold text-slate-950 hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              >
                Clock Pulse (CLK ↑)
              </TactileButton>

              <TactileButton
                dir="ltr"
                onClick={handleDffReset}
                className="w-full rounded-xl border border-slate-600 bg-[#0B1220] py-2 font-mono text-xs font-semibold text-slate-300 hover:border-rose-400 hover:text-rose-200"
              >
                Async Reset (Q ← 0)
              </TactileButton>
            </div>

            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-slate-800 bg-[#131C2E] p-4 text-xs leading-6 text-slate-200"
            >
              {dffEventText}
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 3: 8-Bit Register */}
      {tab === 'reg8' ? (
        <div className="space-y-5 p-5 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#131C2E] p-4">
            <div className="flex flex-wrap items-center gap-2">
              {BYTE_PRESETS.map((preset) => (
                <TactileButton
                  key={preset.label}
                  dir="ltr"
                  onClick={() => setRegInput(preset.value)}
                  className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold ${
                    regInput === preset.value
                      ? 'border-cyan-400 bg-cyan-950 text-cyan-200'
                      : 'border-slate-700 bg-[#0B1220] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {preset.label}
                </TactileButton>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <TactileButton
                dir="ltr"
                aria-pressed={regWe === 1}
                onClick={() => setRegWe((p) => (p === 1 ? 0 : 1))}
                className={`rounded-xl border px-3 py-2 font-mono text-xs font-bold ${
                  regWe === 1
                    ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                    : 'border-slate-600 bg-[#0B1220] text-slate-400'
                }`}
              >
                WE = {regWe}
              </TactileButton>

              <TactileButton
                dir="ltr"
                onClick={handleRegClockPulse}
                className="rounded-xl bg-amber-500 px-4 py-2 font-mono text-xs font-extrabold text-slate-950 hover:bg-amber-400"
              >
                CLK ↑ Latch
              </TactileButton>

              <TactileButton
                dir="ltr"
                onClick={handleRegReset}
                className="rounded-xl border border-slate-600 bg-[#0B1220] px-3 py-2 font-mono text-xs text-slate-300 hover:border-rose-400"
              >
                Reset
              </TactileButton>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Input Bus 8 Bits */}
            <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200">
                  ورودی ۸ بیتی (Data Bus)
                </span>
                <span dir="ltr" className="font-mono font-bold text-cyan-300 tabular-nums">
                  0x{regInput.toString(16).toUpperCase().padStart(2, '0')} ({regInput})
                </span>
              </div>
              <div dir="ltr" className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {regBits.map((bit, idx) => {
                  const bitPos = 7 - idx
                  return (
                    <TactileButton
                      key={bitPos}
                      aria-label={`تغییر بیت ورودی ${bitPos}`}
                      onClick={() => setRegInput((prev) => prev ^ (1 << bitPos))}
                      className={`rounded-lg border py-2 font-mono text-xs font-bold tabular-nums ${
                        bit === 1
                          ? 'border-cyan-400 bg-cyan-950 text-cyan-200'
                          : 'border-slate-700 bg-[#131C2E] text-slate-400'
                      }`}
                    >
                      <span className="block text-[10px] text-slate-400">
                        b{bitPos}
                      </span>
                      {bit}
                    </TactileButton>
                  )
                })}
              </div>
            </div>

            {/* Stored Register Q7..Q0 */}
            <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200">
                  مقدار ذخیره‌شده در ثبات (Q7..Q0)
                </span>
                <span
                  key={regState.value}
                  dir="ltr"
                  className="animate-value-pop font-mono font-bold text-emerald-300 tabular-nums"
                >
                  0x{regState.value.toString(16).toUpperCase().padStart(2, '0')} ({regState.value})
                </span>
              </div>
              <div dir="ltr" className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {storedBits.map((bit, idx) => {
                  const bitPos = 7 - idx
                  return (
                    <div
                      key={bitPos}
                      className={`rounded-lg border py-2 text-center font-mono text-xs font-bold tabular-nums ${
                        bit === 1
                          ? 'border-emerald-400 bg-emerald-950 text-emerald-300'
                          : 'border-slate-800 bg-[#131C2E] text-slate-500'
                      }`}
                    >
                      <span className="block text-[10px] text-slate-400">
                        Q{bitPos}
                      </span>
                      {bit}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-slate-800 bg-[#131C2E] px-4 py-2.5 text-xs text-slate-200"
          >
            {regEventText}
          </div>
        </div>
      ) : null}
    </section>
  )
}
