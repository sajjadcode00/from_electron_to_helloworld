import { useEffect, useId, useRef, useState } from 'react'
import { evaluateCircuit, type LedStatus } from '../../engine/circuit.ts'
import { playBurnPop, playClick } from '../../state/sound.ts'
import { TactileButton } from '../ui/TactileButton.tsx'

interface Stage1CircuitLabProps {
  readonly isCompleted: boolean
  readonly onMission: (missionId: string) => void
  readonly onMistake: () => void
  readonly onComplete: (options?: {
    readonly precisionAchieved?: boolean
    readonly payload?: unknown
  }) => void
}

const RESISTANCE_PRESETS: readonly number[] = [
  100, 220, 330, 470, 560, 1000, 4700,
]

const DIGIT_COLORS: readonly string[] = [
  '#1E293B',
  '#78350F',
  '#DC2626',
  '#EA580C',
  '#EAB308',
  '#16A34A',
  '#2563EB',
  '#9333EA',
  '#64748B',
  '#F8FAFC',
]

const MULTIPLIER_COLORS: Readonly<Record<number, string>> = {
  0: '#1E293B',
  1: '#78350F',
  2: '#DC2626',
  3: '#EA580C',
  4: '#EAB308',
}

function getResistorBandColors(
  ohms: number,
): readonly [string, string, string, string] {
  const clamped = Math.max(10, Math.min(99000, Math.round(ohms)))
  const digits = Math.floor(Math.log10(clamped)) + 1
  const multiplier = Math.max(0, digits - 2)
  const sig = Math.round(clamped / 10 ** multiplier)
  const tens = Math.min(9, Math.floor(sig / 10))
  const ones = Math.min(9, sig % 10)
  return [
    DIGIT_COLORS[tens],
    DIGIT_COLORS[ones],
    MULTIPLIER_COLORS[multiplier] ?? '#1E293B',
    '#D97706',
  ]
}

function formatOhmLabel(ohms: number): string {
  if (ohms >= 1000) {
    const k = ohms / 1000
    return `${Number.isInteger(k) ? k : k.toFixed(1)} kΩ`
  }
  return `${ohms} Ω`
}

const STATUS_META: Readonly<
  Record<LedStatus, { readonly labelFa: string; readonly badgeClass: string }>
> = {
  off: {
    labelFa: 'خاموش (بدون جریان)',
    badgeClass: 'border-slate-600 bg-slate-800 text-slate-300',
  },
  dim: {
    labelFa: 'نور ضعیف (< 2 mA)',
    badgeClass: 'border-cyan-500/40 bg-cyan-950/60 text-cyan-200',
  },
  optimal: {
    labelFa: 'روشن و ایمن (2–20 mA)',
    badgeClass: 'border-emerald-500/50 bg-emerald-950/70 text-emerald-300',
  },
  warning: {
    labelFa: 'هشدار جریان بالا (20–30 mA)',
    badgeClass: 'border-amber-500/60 bg-amber-950/70 text-amber-300',
  },
  burned: {
    labelFa: 'سوخته! (> 30 mA)',
    badgeClass: 'border-rose-500/70 bg-rose-950/80 text-rose-300',
  },
}

export function Stage1CircuitLab({
  isCompleted,
  onMission,
  onMistake,
  onComplete,
}: Stage1CircuitLabProps) {
  const voltageSliderId = useId()
  const resistanceSliderId = useId()

  const [voltageV, setVoltageV] = useState(9)
  const [resistanceOhm, setResistanceOhm] = useState(100)
  const [switchClosed, setSwitchClosed] = useState(false)

  const result = evaluateCircuit({
    voltageV,
    resistanceOhm,
    switchClosed,
    ledVfV: 2.0,
  })

  const prevStatusRef = useRef<LedStatus>(result.status)
  useEffect(() => {
    if (result.status === 'burned' && prevStatusRef.current !== 'burned') {
      playBurnPop()
      onMistake()
    }
    prevStatusRef.current = result.status
  }, [result.status, onMistake])

  useEffect(() => {
    if (switchClosed) {
      onMission('close-switch')
    }
  }, [switchClosed, onMission])

  const goalMet =
    switchClosed &&
    result.status === 'optimal' &&
    result.currentMa >= 10 &&
    result.currentMa <= 15

  useEffect(() => {
    if (goalMet) {
      onMission('precision-band')
      if (!isCompleted) {
        onComplete({
          precisionAchieved: true,
          payload: { voltageV, resistanceOhm, switchClosed },
        })
      }
    }
  }, [
    goalMet,
    isCompleted,
    voltageV,
    resistanceOhm,
    switchClosed,
    onMission,
    onComplete,
  ])

  const bands = getResistorBandColors(resistanceOhm)
  const statusInfo = STATUS_META[result.status]

  const wireColor =
    result.status === 'burned'
      ? '#EF4444'
      : result.status === 'warning'
        ? '#F59E0B'
        : result.currentMa >= 2
          ? '#10B981'
          : result.currentMa > 0
            ? '#22D3EE'
            : '#475569'

  const ledFill =
    result.status === 'burned'
      ? '#27272A'
      : result.status === 'optimal'
        ? '#34D399'
        : result.status === 'warning'
          ? '#FB923C'
          : result.status === 'dim'
            ? '#0E7490'
            : '#1E293B'

  // Sweet-spot gauge marker mapped onto 0..35 mA scale
  const gaugePct = Math.min(100, (result.currentMa / 35) * 100)

  const toggleSwitch = () => {
    playClick()
    setSwitchClosed((prev) => !prev)
  }

  return (
    <section
      aria-label="آزمایشگاه مرحلهٔ اول: ولتاژ، مقاومت و LED"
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
            میز کار مدار DC و LED
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            role="status"
            aria-live="polite"
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusInfo.badgeClass} ${
              result.status === 'warning' ? 'animate-pulse-warning' : ''
            }`}
          >
            {statusInfo.labelFa}
          </span>
          {result.status === 'burned' ? (
            <TactileButton
              onClick={() => {
                setSwitchClosed(false)
                setResistanceOhm(220)
                setVoltageV(5)
              }}
              className="min-h-11 rounded-lg border border-red-500/40 bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
            >
              تعویض LED سوخته
            </TactileButton>
          ) : null}
        </div>
      </div>

      {/* Crisp Fault Alert when LED burns */}
      {result.status === 'burned' ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-red-500/30 bg-red-950/40 px-5 py-2.5 text-xs font-medium text-red-100"
        >
          <span>
            اضافه‌جریان: دیود آسیب دید — مقاومت را افزایش دهید یا ولتاژ را کم کنید.
          </span>
          <TactileButton
            onClick={() => {
              setResistanceOhm(220)
              setVoltageV(5)
            }}
            className="min-h-11 rounded-lg border border-red-400/40 bg-red-900/80 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
          >
            تنظیم سریع ایمن (220 Ω)
          </TactileButton>
        </div>
      ) : null}

      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[1.35fr_1fr] lg:p-6">
        {/* Interactive Schematic + Sweet-Spot Gauge */}
        <div className="bench-grid flex flex-col justify-between space-y-4 rounded-xl border border-[#1E293B] bg-[#0F172A] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>شماتیک تعاملی مدار (روی کلید کلیک کنید)</span>
            <span dir="ltr" translate="no" className="font-mono text-amber-300">
              Conventional Current: + → −
            </span>
          </div>

          <svg
            viewBox="0 0 640 300"
            className="h-auto w-full select-none"
            role="img"
            aria-label="شماتیک مدار منبع تغذیه، کلید، مقاومت ۴ نواری و دیود نورانی LED"
          >
            <defs>
              <radialGradient id="led-glow-s1" cx="50%" cy="50%" r="50%">
                <stop
                  offset="0%"
                  stopColor={
                    result.status === 'warning' ? '#F59E0B' : '#10B981'
                  }
                  stopOpacity="0.65"
                />
                <stop
                  offset="100%"
                  stopColor={
                    result.status === 'warning' ? '#F59E0B' : '#10B981'
                  }
                  stopOpacity="0"
                />
              </radialGradient>
            </defs>

            {/* Base Loop Wires */}
            <path
              d="M 100 105 L 100 60 L 210 60"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 290 60 L 345 60"
              fill="none"
              stroke={wireColor}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M 465 60 L 540 60 L 540 118"
              fill="none"
              stroke={wireColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 540 182 L 540 245 L 100 245 L 100 195"
              fill="none"
              stroke={switchClosed && result.currentA > 0 ? '#38BDF8' : '#475569'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Animated Conventional Current Flow Overlay */}
            {result.currentA > 0 && result.status !== 'burned' ? (
              <path
                d="M 100 105 L 100 60 L 540 60 L 540 245 L 100 245 L 100 195"
                fill="none"
                stroke="#FDE68A"
                strokeWidth="1.75"
                strokeLinecap="round"
                className="animate-current-flow opacity-75"
              />
            ) : null}

            {/* DC Voltage Source */}
            <g transform="translate(100, 150)">
              <circle
                cx="0"
                cy="0"
                r="42"
                fill="#0B1220"
                stroke="#F59E0B"
                strokeWidth="2"
              />
              <text
                x="0"
                y="-16"
                textAnchor="middle"
                fill="#F59E0B"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                +
              </text>
              <text
                x="0"
                y="6"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="15"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {voltageV.toFixed(1)} V
              </text>
              <text
                x="0"
                y="26"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="14"
                fontFamily="monospace"
              >
                −
              </text>
            </g>

            {/* Interactive Mechanical Rocker Switch */}
            <g
              role="button"
              tabIndex={0}
              aria-label={switchClosed ? 'باز کردن کلید مدار' : 'بستن کلید مدار'}
              aria-pressed={switchClosed}
              onClick={toggleSwitch}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  toggleSwitch()
                }
              }}
              className="cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
            >
              <rect
                x="200"
                y="22"
                width="100"
                height="58"
                rx="8"
                fill="rgba(11, 18, 32, 0.85)"
                stroke={switchClosed ? '#10B981' : '#64748B'}
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <circle cx="212" cy="60" r="4.5" fill="#F59E0B" />
              <circle cx="288" cy="60" r="4.5" fill={wireColor} />
              <line
                x1="212"
                y1="60"
                x2={switchClosed ? 288 : 276}
                y2={switchClosed ? 60 : 32}
                stroke={switchClosed ? '#10B981' : '#CBD5E1'}
                strokeWidth="3"
                strokeLinecap="round"
                className="motion-safe-transition transition-[stroke] duration-150"
              />
              <text
                x="250"
                y="16"
                textAnchor="middle"
                fill="#CBD5E1"
                fontSize="12"
                fontFamily="monospace"
              >
                SW: {switchClosed ? 'CLOSED' : 'OPEN'}
              </text>
            </g>

            {/* 4-Band Color-Coded Resistor */}
            <g transform="translate(345, 40)">
              <rect
                x="0"
                y="0"
                width="120"
                height="40"
                rx="8"
                fill="#D6B98C"
                stroke="#94A3B8"
                strokeWidth="1.5"
              />
              <rect x="18" y="2" width="11" height="36" fill={bands[0]} />
              <rect x="39" y="2" width="11" height="36" fill={bands[1]} />
              <rect x="60" y="2" width="11" height="36" fill={bands[2]} />
              <rect x="92" y="2" width="9" height="36" fill={bands[3]} />
              <text
                x="60"
                y="-10"
                textAnchor="middle"
                fill="#E2E8F0"
                fontSize="13"
                fontFamily="monospace"
              >
                R = {formatOhmLabel(resistanceOhm)}
              </text>
            </g>

            {/* LED Indicator + Technical Fault Marker */}
            <g transform="translate(540, 150)">
              {result.status === 'optimal' || result.status === 'warning' ? (
                <circle cx="0" cy="0" r="46" fill="url(#led-glow-s1)" />
              ) : null}

              {result.status === 'burned' ? (
                <g aria-hidden="true">
                  <circle
                    cx="0"
                    cy="0"
                    r="35"
                    fill="none"
                    stroke="#EF4444"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                  <text
                    x="0"
                    y="-42"
                    textAnchor="middle"
                    fill="#F87171"
                    fontSize="11"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    FAULT: OVERCURRENT
                  </text>
                </g>
              ) : null}

              <circle
                cx="0"
                cy="0"
                r="28"
                fill={ledFill}
                stroke={
                  result.status === 'burned'
                    ? '#EF4444'
                    : result.status === 'warning'
                      ? '#F59E0B'
                      : result.currentMa >= 2
                        ? '#10B981'
                        : '#64748B'
                }
                strokeWidth="2"
              />
              <polygon
                points="-10,-10 10,-10 0,8"
                fill="none"
                stroke="#F8FAFC"
                strokeWidth="1.75"
              />
              <line
                x1="-10"
                y1="10"
                x2="10"
                y2="10"
                stroke="#F8FAFC"
                strokeWidth="1.75"
              />
              {result.status === 'burned' ? (
                <path
                  d="M -9 -15 L 3 -3 L -4 5 L 9 16"
                  fill="none"
                  stroke="#EF4444"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                />
              ) : null}
              <text
                x="-42"
                y="4"
                textAnchor="end"
                fill="#CBD5E1"
                fontSize="12"
                fontFamily="monospace"
              >
                LED (Vf=2.0V)
              </text>
            </g>

            {/* Bottom Current Summary */}
            <text
              x="320"
              y="274"
              textAnchor="middle"
              fill={result.currentA > 0 ? '#E2E8F0' : '#64748B'}
              fontSize="12"
              fontFamily="monospace"
            >
              I = {result.currentMa.toFixed(2)} mA
            </text>
          </svg>

          {/* Visual Current Sweet-Spot Gauge (0 -> 2 -> 20 -> 30+ mA) */}
          <div className="rounded-xl border border-[#1E293B] bg-[#0B1220] p-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-300">
                نشانگر ناحیهٔ هدف جریان LED
              </span>
              <span
                dir="ltr"
                className="font-mono font-bold text-emerald-300 tabular-nums"
              >
                Target: 10–15 mA
              </span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-800">
              {/* Zone segments on 0..35 mA scale */}
              <div
                style={{ left: '0%', width: '5.7%' }}
                className="absolute inset-y-0 bg-sky-900/70"
              />
              <div
                style={{ left: '5.7%', width: '51.4%' }}
                className="absolute inset-y-0 bg-emerald-600/75"
              />
              <div
                style={{ left: '57.1%', width: '28.6%' }}
                className="absolute inset-y-0 bg-amber-500/70"
              />
              <div
                style={{ left: '85.7%', width: '14.3%' }}
                className="absolute inset-y-0 bg-red-600/80"
              />
              {/* Needle */}
              <div
                style={{ left: `calc(${gaugePct}% - 3px)` }}
                className="motion-safe-transition absolute inset-y-0 w-1.5 rounded-full bg-white shadow-sm transition-[left] duration-150"
              />
            </div>
            <div
              dir="ltr"
              className="mt-1 flex justify-between font-mono text-[10px] text-slate-400 tabular-nums"
            >
              <span>0 mA</span>
              <span className="text-emerald-300">2 mA</span>
              <span className="text-emerald-300">20 mA</span>
              <span className="text-red-300">30 mA+</span>
            </div>
          </div>
        </div>

        {/* Controls & Instrument Readouts */}
        <div className="flex flex-col justify-between space-y-4">
          <div className="space-y-4 rounded-xl border border-[#1E293B] bg-[#0F172A] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-200">
                کلید مدار
              </span>
              <TactileButton
                aria-pressed={switchClosed}
                onClick={() => setSwitchClosed((prev) => !prev)}
                className={`min-h-11 rounded-lg px-4 py-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
                  switchClosed
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {switchClosed ? 'کلید بسته است (ON)' : 'کلید باز است (OFF)'}
              </TactileButton>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor={voltageSliderId}
                  className="font-semibold text-slate-200"
                >
                  ولتاژ منبع تغذیه
                </label>
                <span
                  dir="ltr"
                  className="font-mono font-bold text-amber-300 tabular-nums"
                >
                  {voltageV.toFixed(1)} V
                </span>
              </div>
              <input
                id={voltageSliderId}
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={voltageV}
                onChange={(e) => setVoltageV(Number(e.target.value))}
                className="h-6 w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor={resistanceSliderId}
                  className="font-semibold text-slate-200"
                >
                  مقاومت محافظ
                </label>
                <span
                  dir="ltr"
                  className="font-mono font-bold text-sky-300 tabular-nums"
                >
                  {formatOhmLabel(resistanceOhm)}
                </span>
              </div>
              <input
                id={resistanceSliderId}
                type="range"
                min={10}
                max={10000}
                step={10}
                value={resistanceOhm}
                onChange={(e) => setResistanceOhm(Number(e.target.value))}
                className="h-6 w-full accent-[#38BDF8]"
              />
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {RESISTANCE_PRESETS.map((ohm) => (
                  <TactileButton
                    key={ohm}
                    dir="ltr"
                    onClick={() => setResistanceOhm(ohm)}
                    className={`min-h-11 rounded-lg border px-3 py-2 font-mono text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
                      resistanceOhm === ohm
                        ? 'border-[#38BDF8] bg-[#00629B]/40 text-sky-200'
                        : 'border-[#1E293B] bg-[#0B1220] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {formatOhmLabel(ohm)}
                  </TactileButton>
                ))}
              </div>
            </div>
          </div>

          {/* Readout Cards with Pop on Status/Logic Change */}
          <div className="grid grid-cols-2 gap-2.5">
            <div
              key={`i-${result.status}`}
              className="animate-value-pop rounded-xl border border-[#1E293B] bg-[#0F172A] p-3"
            >
              <div className="text-[11px] text-slate-400">جریان مدار</div>
              <div
                dir="ltr"
                className="mt-1 font-mono text-base font-bold text-emerald-300 tabular-nums"
              >
                {result.currentMa.toFixed(2)} mA
              </div>
            </div>
            <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-3">
              <div className="text-[11px] text-slate-400">توان مقاومت</div>
              <div
                dir="ltr"
                className="mt-1 font-mono text-base font-bold text-amber-300 tabular-nums"
              >
                {result.resistorPowerMw.toFixed(1)} mW
              </div>
            </div>
            <div
              key={`logic-${result.logicLevel}`}
              className="animate-value-pop rounded-xl border border-[#1E293B] bg-[#0F172A] p-3"
            >
              <div className="text-[11px] text-slate-400">سطح منطقی</div>
              <div
                dir="ltr"
                className="mt-1 font-mono text-base font-bold text-sky-300 tabular-nums"
              >
                Logic {result.logicLevel}
              </div>
            </div>
            <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-3">
              <div className="text-[11px] text-slate-400">قانون اهم</div>
              <div
                dir="ltr"
                translate="no"
                className="mt-1 font-mono text-xs text-slate-200 tabular-nums"
              >
                I = (V − Vf) / R
              </div>
            </div>
          </div>

          {switchClosed &&
          result.status === 'optimal' &&
          (result.currentMa < 10 || result.currentMa > 15) ? (
            <p className="rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
              جریان ایمن است، ولی برای تکمیل مأموریت دقیقاً بازهٔ{' '}
              <span dir="ltr" className="font-mono font-bold">
                10–15 mA
              </span>{' '}
              را هدف بگیرید (مثلاً در <span dir="ltr" className="font-mono">9V</span> با{' '}
              <span dir="ltr" className="font-mono">560 Ω</span>).
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
