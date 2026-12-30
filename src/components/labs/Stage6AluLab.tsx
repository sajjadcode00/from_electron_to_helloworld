import { useEffect, useId, useState } from 'react'
import { evaluateAlu, type AluOp } from '../../engine/alu.ts'
import { TactileButton } from '../ui/TactileButton.tsx'

interface Stage6AluLabProps {
  readonly isCompleted: boolean
  readonly onMission: (missionId: string) => void
  readonly onMistake: () => void
  readonly onComplete: (options?: {
    readonly precisionAchieved?: boolean
    readonly payload?: unknown
  }) => void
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
  onMistake: _onMistake,
  onComplete,
}: Stage6AluLabProps) {
  const sliderAId = useId()
  const sliderBId = useId()

  const [op, setOp] = useState<AluOp>('PASS_B')
  const [a, setA] = useState(65)
  const [b, setB] = useState(0)

  const [asciiCasePayload, setAsciiCasePayload] = useState<{
    readonly op: AluOp
    readonly a: number
    readonly b: number
  } | null>(null)
  const [zeroCarryPayload, setZeroCarryPayload] = useState<{
    readonly op: AluOp
    readonly a: number
    readonly b: number
  } | null>(null)
  const [borrowPayload, setBorrowPayload] = useState<{
    readonly op: AluOp
    readonly a: number
    readonly b: number
  } | null>(null)

  const seenAsciiCase = asciiCasePayload !== null
  const seenZeroCarry = zeroCarryPayload !== null
  const seenBorrow = borrowPayload !== null

  const res = evaluateAlu(op, a, b)

  const applyAluState = (nextOp: AluOp, nextA: number, nextB: number) => {
    setOp(nextOp)
    setA(nextA)
    setB(nextB)
    const nextRes = evaluateAlu(nextOp, nextA, nextB)
    if (
      (nextOp === 'OR' || nextOp === 'XOR') &&
      nextRes.a === 65 &&
      nextRes.result === 97
    ) {
      setAsciiCasePayload({ op: nextOp, a: nextRes.a, b: nextRes.b })
    }
    if (nextRes.zero && nextRes.carry === 1) {
      setZeroCarryPayload({ op: nextOp, a: nextRes.a, b: nextRes.b })
    }
    if (nextOp === 'SUB' && nextRes.carry === 1) {
      setBorrowPayload({ op: nextOp, a: nextRes.a, b: nextRes.b })
    }
  }

  useEffect(() => {
    if (seenAsciiCase) onMission('alu-ascii-case')
    if (seenZeroCarry) onMission('alu-flags-zc')
    if (seenBorrow) onMission('alu-borrow')
    if (asciiCasePayload && zeroCarryPayload && borrowPayload && !isCompleted) {
      onComplete({
        precisionAchieved: true,
        payload: {
          asciiCase: asciiCasePayload,
          zeroCarry: zeroCarryPayload,
          borrow: borrowPayload,
        },
      })
    }
  }, [
    seenAsciiCase,
    seenZeroCarry,
    seenBorrow,
    asciiCasePayload,
    zeroCarryPayload,
    borrowPayload,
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
    <div dir="ltr" className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
      {Array.from({ length: 8 }, (_, idx) => {
        const bitPos = 7 - idx
        const bit = ((value >> bitPos) & 1) === 1 ? 1 : 0
        return (
          <TactileButton
            key={bitPos}
            aria-label={`تغییر بیت ${bitPos} ورودی ${label}`}
            onClick={() => onChange((value ^ (1 << bitPos)) & 0xff)}
            className={`min-h-11 rounded-lg border py-1.5 font-mono text-xs font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
              bit === 1
                ? activeColorClass
                : 'border-[#1E293B] bg-[#0B1220] text-slate-400'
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
      className="overflow-hidden rounded-2xl border border-[#1E293B] bg-[#0B1220] text-slate-100 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] bg-[#0F172A] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-amber-400"
          />
          <h2 className="text-sm font-bold text-white sm:text-base">
            واحد حساب و منطق ۸ بیتی (ALU)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-[#38BDF8]/30 bg-[#00629B]/25 px-3 py-1 text-sky-200">
            زنجیره‌سازی دو جمع‌کنندهٔ ۴ بیتی → ۸ بیت
          </span>
        </div>
      </div>

      {/* Operand Loader Bar (student picks the matching ALU op) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#1E293B] bg-[#0B1220] px-5 py-2.5 text-xs">
        <span className="font-semibold text-slate-400">بارگذاری ورودی:</span>
        <TactileButton
          dir="ltr"
          onClick={() => applyAluState('PASS_B', 65, 32)}
          className="min-h-11 rounded-lg border border-emerald-500/35 bg-emerald-950/35 px-3 py-1.5 font-mono text-emerald-200 hover:bg-emerald-950/60"
        >
          A=&apos;A&apos;(65), B=32
        </TactileButton>
        <TactileButton
          dir="ltr"
          onClick={() => applyAluState('PASS_B', 255, 1)}
          className="min-h-11 rounded-lg border border-amber-500/40 bg-amber-950/35 px-3 py-1.5 font-mono text-amber-200 hover:bg-amber-950/60"
        >
          A=255, B=1
        </TactileButton>
        <TactileButton
          dir="ltr"
          onClick={() => applyAluState('PASS_B', 5, 10)}
          className="min-h-11 rounded-lg border border-red-500/35 bg-red-950/35 px-3 py-1.5 font-mono text-red-200 hover:bg-red-950/60"
        >
          A=5, B=10
        </TactileButton>
      </div>

      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[1.2fr_1fr] lg:p-6">
        {/* Iconic ALU Trapezoid SVG + Status Flag LEDs */}
        <div className="bench-grid flex flex-col justify-between space-y-4 rounded-xl border border-[#1E293B] bg-[#0F172A] p-4">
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
              strokeWidth="3.5"
            />
            <rect
              x="95"
              y="10"
              width="140"
              height="38"
              rx="8"
              fill="#0B1220"
              stroke="#10B981"
              strokeWidth="1.75"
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
              stroke="#38BDF8"
              strokeWidth="3.5"
            />
            <rect
              x="345"
              y="10"
              width="140"
              height="38"
              rx="8"
              fill="#0B1220"
              stroke="#38BDF8"
              strokeWidth="1.75"
            />
            <text
              x="415"
              y="33"
              textAnchor="middle"
              fill="#7DD3FC"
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
              strokeWidth="2.25"
            />
            <rect
              x="10"
              y="120"
              width="86"
              height="44"
              rx="8"
              fill="#0B1220"
              stroke="#F59E0B"
              strokeWidth="1.75"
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
              fill="#0B1220"
              stroke="#38BDF8"
              strokeWidth="2"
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
              strokeWidth="3.5"
            />
            <rect
              x="160"
              y="246"
              width="260"
              height="44"
              rx="8"
              fill="#064E3B"
              stroke="#10B981"
              strokeWidth="1.75"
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
                  ? 'border-emerald-400 bg-emerald-950/60 text-emerald-300'
                  : flag.color === 'amber'
                    ? 'border-amber-400 bg-amber-950/60 text-amber-300'
                    : flag.color === 'cyan'
                      ? 'border-[#38BDF8] bg-[#00629B]/40 text-sky-200'
                      : 'border-red-400 bg-red-950/60 text-red-300'

              return (
                <div
                  key={flag.label}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 font-mono text-xs font-bold ${
                    flag.active
                      ? activeClass
                      : 'border-[#1E293B] bg-[#0B1220] text-slate-500'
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
          <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-4">
            <div className="mb-2.5 text-xs font-bold text-slate-200">
              انتخاب عملیات ALU:
            </div>
            <div dir="ltr" className="grid grid-cols-4 gap-2">
              {ALU_OPS.map((item) => (
                <TactileButton
                  key={item}
                  onClick={() => applyAluState(item, a, b)}
                  className={`min-h-11 rounded-lg border py-2 font-mono text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
                    op === item
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-[#1E293B] bg-[#0B1220] text-slate-200 hover:border-slate-600'
                  }`}
                >
                  {item}
                </TactileButton>
              ))}
            </div>

            {op === 'SUB' ? (
              <p className="mt-3 rounded-lg border border-amber-500/35 bg-amber-950/35 px-3 py-2 text-xs leading-6 text-amber-200">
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
          <div className="space-y-2.5 rounded-xl border border-[#1E293B] bg-[#0F172A] p-4">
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
                  className="min-h-11 w-16 rounded-lg border border-[#1E293B] bg-[#0B1220] px-2 py-1 text-center font-mono text-xs text-white tabular-nums"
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
              className="h-6 w-full accent-emerald-400"
            />
            {renderBitRow(
              'A',
              a,
              (nextA) => applyAluState(op, nextA, b),
              'border-emerald-400 bg-emerald-950/70 text-emerald-200',
            )}
          </div>

          {/* Operand B Controls */}
          <div className="space-y-2.5 rounded-xl border border-[#1E293B] bg-[#0F172A] p-4">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor={sliderBId} className="font-bold text-sky-300">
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
                  className="min-h-11 w-16 rounded-lg border border-[#1E293B] bg-[#0B1220] px-2 py-1 text-center font-mono text-xs text-white tabular-nums"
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
              className="h-6 w-full accent-[#38BDF8]"
            />
            {renderBitRow(
              'B',
              b,
              (nextB) => applyAluState(op, a, nextB),
              'border-[#38BDF8] bg-[#00629B]/40 text-sky-200',
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
