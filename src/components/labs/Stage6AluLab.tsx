import { useEffect, useId, useState } from 'react'
import { evaluateAlu, type AluOp } from '../../engine/alu.ts'
import { TactileButton } from '../ui/TactileButton.tsx'

interface Stage6AluLabProps {
  readonly isCompleted: boolean
  readonly onMission: (missionId: string) => void
  readonly onComplete: () => void
}

const ALU_OPS: readonly AluOp[] = [
  'PASS_B',
  'ADD',
  'SUB',
  'AND',
  'OR',
  'XOR',
  'NOT',
  'SHL',
]

function formatByteHex(value: number): string {
  return `0x${(value & 0xff).toString(16).toUpperCase().padStart(2, '0')}`
}

function formatByteBin(value: number): string {
  return (value & 0xff).toString(2).padStart(8, '0')
}

function toAsciiHint(value: number): string {
  if (value >= 0x20 && value <= 0x7e) {
    return `'${String.fromCharCode(value)}'`
  }
  return '—'
}

export function Stage6AluLab({
  isCompleted,
  onMission,
  onComplete,
}: Stage6AluLabProps) {
  const sliderAId = useId()
  const sliderBId = useId()

  const [op, setOp] = useState<AluOp>('ADD')
  const [a, setA] = useState(255)
  const [b, setB] = useState(1)

  const [seenAddCarry, setSeenAddCarry] = useState(true)
  const [seenLogicOp, setSeenLogicOp] = useState(false)
  const [seenZeroFlag, setSeenZeroFlag] = useState(true)

  const res = evaluateAlu(op, a, b)

  const applyAluState = (nextOp: AluOp, nextA: number, nextB: number) => {
    setOp(nextOp)
    setA(nextA)
    setB(nextB)
    const nextRes = evaluateAlu(nextOp, nextA, nextB)
    if (nextOp === 'ADD' && nextRes.carry === 1) {
      setSeenAddCarry(true)
    }
    if (nextOp === 'AND' || nextOp === 'OR' || nextOp === 'XOR') {
      setSeenLogicOp(true)
    }
    if (nextRes.zero) {
      setSeenZeroFlag(true)
    }
  }

  useEffect(() => {
    if (seenAddCarry) onMission('alu-add-carry')
    if (seenLogicOp) onMission('alu-logic')
    if (seenZeroFlag) onMission('alu-zero')
    if (seenAddCarry && seenLogicOp && seenZeroFlag && !isCompleted) {
      onComplete()
    }
  }, [
    seenAddCarry,
    seenLogicOp,
    seenZeroFlag,
    isCompleted,
    onMission,
    onComplete,
  ])

  const renderBitRow = (
    label: string,
    value: number,
    onChange: (next: number) => void,
    activeColorClass: string,
  ) => (
    <div dir="ltr" className="grid grid-cols-8 gap-1">
      {Array.from({ length: 8 }, (_, idx) => {
        const bitPos = 7 - idx
        const bit = ((value >> bitPos) & 1) === 1 ? 1 : 0
        return (
          <TactileButton
            key={bitPos}
            aria-label={`تغییر بیت ${bitPos} ورودی ${label}`}
            onClick={() => onChange((value ^ (1 << bitPos)) & 0xff)}
            className={`rounded-md border py-1 font-mono text-xs font-bold tabular-nums ${
              bit === 1
                ? activeColorClass
                : 'border-slate-700 bg-[#0B1220] text-slate-500'
            }`}
          >
            {bit}
          </TactileButton>
        )
      })}
    </div>
  )

  return (
    <section
      aria-label="آزمایشگاه مرحلهٔ ششم: واحد حساب و منطق ۸ بیتی"
      className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A] text-slate-100 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#131C2E] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-amber-400"
          />
          <h2 className="text-sm font-bold text-white sm:text-base">
            واحد حساب و منطق ۸ بیتی (ALU)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-cyan-500/40 bg-cyan-950/50 px-3 py-1 text-cyan-200">
            زنجیره‌سازی دو جمع‌کنندهٔ ۴ بیتی → ۸ بیت
          </span>
        </div>
      </div>

      {/* Quick Presets Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 bg-[#0B1220] px-5 py-2.5 text-xs">
        <span className="font-semibold text-slate-400">آزمایش‌های سریع:</span>
        <TactileButton
          dir="ltr"
          onClick={() => applyAluState('ADD', 255, 1)}
          className="rounded-lg border border-amber-500/50 bg-amber-950/40 px-2.5 py-1 font-mono text-amber-200 hover:bg-amber-950/70"
        >
          255 + 1 (Wrap &amp; Carry)
        </TactileButton>
        <TactileButton
          dir="ltr"
          onClick={() => applyAluState('SUB', 5, 10)}
          className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-2.5 py-1 font-mono text-rose-200 hover:bg-rose-950/70"
        >
          5 - 10 (Borrow)
        </TactileButton>
        <TactileButton
          dir="ltr"
          onClick={() => applyAluState('ADD', 65, 32)}
          className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-2.5 py-1 font-mono text-emerald-200 hover:bg-emerald-950/70"
        >
          &apos;A&apos;(65) + 32 → &apos;a&apos;(97)
        </TactileButton>
        <TactileButton
          dir="ltr"
          onClick={() => applyAluState('XOR', 0xaa, 0xaa)}
          className="rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-2.5 py-1 font-mono text-cyan-200 hover:bg-cyan-950/70"
        >
          0xAA XOR 0xAA = 0
        </TactileButton>
      </div>

      <div className="grid gap-6 p-5 lg:grid-cols-[1.2fr_1fr] lg:p-6">
        {/* Iconic ALU Trapezoid SVG + Status Flag LEDs */}
        <div className="flex flex-col justify-between space-y-4 rounded-xl border border-slate-800 bg-[#0B1220] p-4">
          <svg
            viewBox="0 0 580 300"
            className="h-auto w-full select-none"
            role="img"
            aria-label="نمودار ذوزنقه‌ای ALU ۸ بیتی با ورودی‌های A و B و پرچم‌های وضعیت"
          >
            {/* Input Bus A */}
            <line
              x1="165"
              y1="25"
              x2="165"
              y2="78"
              stroke="#10B981"
              strokeWidth="6"
            />
            <rect
              x="95"
              y="10"
              width="140"
              height="38"
              rx="8"
              fill="#131C2E"
              stroke="#10B981"
              strokeWidth="2"
            />
            <text
              x="165"
              y="33"
              textAnchor="middle"
              fill="#34D399"
              fontSize="13"
              fontFamily="monospace"
              fontWeight="bold"
            >
              A = {res.a} ({formatByteHex(res.a)})
            </text>

            {/* Input Bus B */}
            <line
              x1="415"
              y1="25"
              x2="415"
              y2="78"
              stroke="#22D3EE"
              strokeWidth="6"
            />
            <rect
              x="345"
              y="10"
              width="140"
              height="38"
              rx="8"
              fill="#131C2E"
              stroke="#22D3EE"
              strokeWidth="2"
            />
            <text
              x="415"
              y="33"
              textAnchor="middle"
              fill="#67E8F9"
              fontSize="13"
              fontFamily="monospace"
              fontWeight="bold"
            >
              B = {res.b} ({formatByteHex(res.b)})
            </text>

            {/* Opcode Side Wire */}
            <line
              x1="40"
              y1="142"
              x2="145"
              y2="142"
              stroke="#F59E0B"
              strokeWidth="4"
            />
            <rect
              x="10"
              y="120"
              width="86"
              height="44"
              rx="8"
              fill="#131C2E"
              stroke="#F59E0B"
              strokeWidth="2"
            />
            <text
              x="53"
              y="146"
              textAnchor="middle"
              fill="#FCD34D"
              fontSize="12"
              fontFamily="monospace"
              fontWeight="bold"
            >
              {op}
            </text>

            {/* Iconic ALU V-Notch Trapezoid Body */}
            <polygon
              points="115,78 245,78 290,115 335,78 465,78 405,215 175,215"
              fill="#131C2E"
              stroke="#38BDF8"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <text
              x="290"
              y="156"
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="20"
              fontFamily="monospace"
              fontWeight="bold"
            >
              8-BIT ALU
            </text>
            <text
              x="290"
              y="180"
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="11"
              fontFamily="monospace"
            >
              mod 256 · [4-bit + 4-bit]
            </text>

            {/* Output Result Bus */}
            <line
              x1="290"
              y1="215"
              x2="290"
              y2="246"
              stroke="#10B981"
              strokeWidth="6"
            />
            <rect
              x="160"
              y="246"
              width="260"
              height="44"
              rx="10"
              fill="#064E3B"
              stroke="#10B981"
              strokeWidth="2.5"
            />
            <text
              x="290"
              y="265"
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="14"
              fontFamily="monospace"
              fontWeight="bold"
            >
              OUT = {res.result} ({formatByteHex(res.result)}){' '}
              {toAsciiHint(res.result)}
            </text>
            <text
              x="290"
              y="282"
              textAnchor="middle"
              fill="#6EE7B7"
              fontSize="11"
              fontFamily="monospace"
            >
              0b{formatByteBin(res.result)}
            </text>
          </svg>

          {/* Status Flag LEDs */}
          <div dir="ltr" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(
              [
                { label: 'ZERO', active: res.zero, color: 'emerald' },
                {
                  label: op === 'SUB' ? 'CARRY/BORROW' : 'CARRY',
                  active: res.carry === 1,
                  color: 'amber',
                },
                { label: 'NEG', active: res.negative, color: 'cyan' },
                { label: 'OVF', active: res.signedOverflow, color: 'rose' },
              ] as const
            ).map((flag) => {
              const activeClass =
                flag.color === 'emerald'
                  ? 'border-emerald-400 bg-emerald-950/70 text-emerald-300'
                  : flag.color === 'amber'
                    ? 'border-amber-400 bg-amber-950/70 text-amber-300'
                    : flag.color === 'cyan'
                      ? 'border-cyan-400 bg-cyan-950/70 text-cyan-300'
                      : 'border-rose-400 bg-rose-950/70 text-rose-300'

              return (
                <div
                  key={flag.label}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 font-mono text-xs font-bold ${
                    flag.active
                      ? activeClass
                      : 'border-slate-800 bg-[#131C2E] text-slate-500'
                  }`}
                >
                  <span>{flag.label}</span>
                  <span>{flag.active ? '1' : '0'}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Operands & Operation Selector */}
        <div className="space-y-4">
          {/* Operations Grid */}
          <div className="rounded-xl border border-slate-800 bg-[#131C2E] p-4">
            <div className="mb-2.5 text-xs font-bold text-slate-200">
              انتخاب عملیات ALU:
            </div>
            <div dir="ltr" className="grid grid-cols-4 gap-2">
              {ALU_OPS.map((item) => (
                <TactileButton
                  key={item}
                  onClick={() => applyAluState(item, a, b)}
                  className={`rounded-xl border py-2 font-mono text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                    op === item
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-[#0B1220] text-slate-200 hover:border-slate-500'
                  }`}
                >
                  {item}
                </TactileButton>
              ))}
            </div>

            {op === 'SUB' ? (
              <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs leading-6 text-amber-200">
                در تفریق (<span dir="ltr" className="font-mono">SUB</span>)، اگر{' '}
                <span dir="ltr" className="font-mono font-bold">
                  A &lt; B
                </span>{' '}
                باشد، بیت{' '}
                <span dir="ltr" className="font-mono font-bold">
                  CARRY = 1
                </span>{' '}
                نشان‌دهندهٔ قرض بدون علامت (Unsigned Borrow، مشابه قرارداد{' '}
                <span dir="ltr" className="font-mono">
                  x86 SUB
                </span>
                ) است.
              </p>
            ) : null}
          </div>

          {/* Operand A Controls */}
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#131C2E] p-4">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor={sliderAId} className="font-bold text-emerald-300">
                عملوند A
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={a}
                  aria-label="مقدار عددی A"
                  onChange={(e) =>
                    applyAluState(
                      op,
                      Math.max(0, Math.min(255, Number(e.target.value) || 0)),
                      b,
                    )
                  }
                  dir="ltr"
                  className="w-16 rounded-lg border border-slate-700 bg-[#0B1220] px-2 py-1 text-center font-mono text-xs text-white tabular-nums"
                />
                <span dir="ltr" className="font-mono text-xs text-slate-400">
                  {formatByteHex(a)}
                </span>
              </div>
            </div>
            <input
              id={sliderAId}
              type="range"
              min={0}
              max={255}
              value={a}
              onChange={(e) => applyAluState(op, Number(e.target.value), b)}
              className="w-full accent-emerald-400"
            />
            {renderBitRow(
              'A',
              a,
              (nextA) => applyAluState(op, nextA, b),
              'border-emerald-400 bg-emerald-950 text-emerald-200',
            )}
          </div>

          {/* Operand B Controls */}
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#131C2E] p-4">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor={sliderBId} className="font-bold text-cyan-300">
                عملوند B
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={b}
                  aria-label="مقدار عددی B"
                  onChange={(e) =>
                    applyAluState(
                      op,
                      a,
                      Math.max(0, Math.min(255, Number(e.target.value) || 0)),
                    )
                  }
                  dir="ltr"
                  className="w-16 rounded-lg border border-slate-700 bg-[#0B1220] px-2 py-1 text-center font-mono text-xs text-white tabular-nums"
                />
                <span dir="ltr" className="font-mono text-xs text-slate-400">
                  {formatByteHex(b)}
                </span>
              </div>
            </div>
            <input
              id={sliderBId}
              type="range"
              min={0}
              max={255}
              value={b}
              onChange={(e) => applyAluState(op, a, Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
            {renderBitRow(
              'B',
              b,
              (nextB) => applyAluState(op, a, nextB),
              'border-cyan-400 bg-cyan-950 text-cyan-200',
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
