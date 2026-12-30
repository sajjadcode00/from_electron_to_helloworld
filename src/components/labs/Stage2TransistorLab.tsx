import { useEffect, useId, useState } from 'react'
import {
  evaluateTransistor,
  type TransistorMode,
} from '../../engine/transistor.ts'
import { SegmentedTabs, type SegmentedTabItem } from '../ui/SegmentedTabs.tsx'
import { TactileButton } from '../ui/TactileButton.tsx'

interface Stage2TransistorLabProps {
  readonly isCompleted: boolean
  readonly onMission: (missionId: string) => void
  readonly onComplete: () => void
}

const MODE_TABS: readonly SegmentedTabItem<TransistorMode>[] = [
  { id: 'switch', label: 'کلید (Switch)' },
  { id: 'inverter', label: 'معکوس‌گر (NOT Gate)' },
]

export function Stage2TransistorLab({
  isCompleted,
  onMission,
  onComplete,
}: Stage2TransistorLabProps) {
  const gateSliderId = useId()
  const [mode, setMode] = useState<TransistorMode>('switch')
  const [vGateV, setVGateV] = useState(0)
  const [verifiedInverterHighOut, setVerifiedInverterHighOut] = useState(false)
  const [verifiedInverterLowOut, setVerifiedInverterLowOut] = useState(false)

  const res = evaluateTransistor({
    mode,
    vGateV,
    vThresholdV: 2.0,
    vSupplyV: 5.0,
    pullUpOhm: 1000,
    ledLoadOhm: 220,
  })

  useEffect(() => {
    if (mode === 'switch' && res.conducting) {
      onMission('switch-on')
    }
    if (mode === 'inverter') {
      onMission('inverter-mode')
    }
  }, [mode, res.conducting, onMission])

  const handleGateChange = (nextV: number) => {
    setVGateV(nextV)
    if (mode === 'inverter') {
      const nextEval = evaluateTransistor({ mode: 'inverter', vGateV: nextV })
      if (nextEval.inputLogic === 0 && nextEval.outputLogic === 1) {
        setVerifiedInverterHighOut(true)
      }
      if (nextEval.inputLogic === 1 && nextEval.outputLogic === 0) {
        setVerifiedInverterLowOut(true)
      }
    }
  }

  const handleModeChange = (nextMode: TransistorMode) => {
    setMode(nextMode)
    if (nextMode === 'inverter') {
      const nextEval = evaluateTransistor({ mode: 'inverter', vGateV })
      if (nextEval.inputLogic === 0 && nextEval.outputLogic === 1) {
        setVerifiedInverterHighOut(true)
      }
      if (nextEval.inputLogic === 1 && nextEval.outputLogic === 0) {
        setVerifiedInverterLowOut(true)
      }
    }
  }

  const bothInverterStatesTested =
    verifiedInverterHighOut && verifiedInverterLowOut

  useEffect(() => {
    if (bothInverterStatesTested) {
      onMission('both-inversions')
      if (!isCompleted) {
        onComplete()
      }
    }
  }, [bothInverterStatesTested, isCompleted, onMission, onComplete])

  const gateWireColor = res.conducting ? '#10B981' : '#64748B'
  const outWireColor = res.outputLogic === 1 ? '#22D3EE' : '#475569'

  return (
    <section
      aria-label="آزمایشگاه مرحلهٔ دوم: ترانزیستور MOSFET و معکوس‌گر"
      className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A] text-slate-100 shadow-sm"
    >
      {/* Header & Sliding Segmented Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#131C2E] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-cyan-400"
          />
          <h2 className="text-sm font-bold text-white sm:text-base">
            آزمایشگاه کلیدزنی N-MOSFET
          </h2>
        </div>

        <div className="w-full sm:w-72">
          <SegmentedTabs
            ariaLabel="حالت کار ترانزیستور"
            items={MODE_TABS}
            value={mode}
            onChange={handleModeChange}
            pillClassName={mode === 'switch' ? 'bg-cyan-600' : 'bg-emerald-600'}
          />
        </div>
      </div>

      <div className="grid gap-6 p-5 lg:grid-cols-[1.35fr_1fr] lg:p-6">
        {/* Interactive Transistor Schematic */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1220] p-4">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span>
              {mode === 'switch'
                ? 'حالت کلید سمت پایین (Low-Side Switch)'
                : 'ساخت گیت منطقی NOT با مقاومت بالاکش'}
            </span>
            <span dir="ltr" translate="no" className="font-mono text-amber-300">
              Vth = {res.vThresholdV.toFixed(1)} V
            </span>
          </div>

          <svg
            viewBox="0 0 600 300"
            className="h-auto w-full select-none"
            role="img"
            aria-label="شماتیک ترانزیستور N-MOSFET در مدار"
          >
            <line
              x1="280"
              y1="28"
              x2="420"
              y2="28"
              stroke="#F59E0B"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <text
              x="350"
              y="18"
              textAnchor="middle"
              fill="#F59E0B"
              fontSize="13"
              fontFamily="monospace"
              fontWeight="bold"
            >
              VCC = {res.vSupplyV.toFixed(1)} V
            </text>

            <line
              x1="350"
              y1="28"
              x2="350"
              y2="55"
              stroke="#F59E0B"
              strokeWidth="3"
            />
            <rect
              x="334"
              y="55"
              width="32"
              height="44"
              rx="6"
              fill="#1E293B"
              stroke="#F59E0B"
              strokeWidth="2"
            />
            <text
              x="318"
              y="82"
              textAnchor="end"
              fill="#CBD5E1"
              fontSize="12"
              fontFamily="monospace"
            >
              {mode === 'switch' ? 'R_load (220Ω)' : 'R_pullup (1kΩ)'}
            </text>

            {mode === 'switch' ? (
              <g>
                <line
                  x1="350"
                  y1="99"
                  x2="350"
                  y2="115"
                  stroke={res.conducting ? '#10B981' : '#64748B'}
                  strokeWidth="3"
                />
                <circle
                  cx="350"
                  cy="128"
                  r="14"
                  fill={res.ledLit ? '#34D399' : '#1E293B'}
                  stroke={res.ledLit ? '#10B981' : '#64748B'}
                  strokeWidth="2.5"
                />
                <text
                  x="318"
                  y="132"
                  textAnchor="end"
                  fill={res.ledLit ? '#34D399' : '#94A3B8'}
                  fontSize="12"
                  fontFamily="monospace"
                >
                  LED {res.ledLit ? 'ON' : 'OFF'}
                </text>
                <line
                  x1="350"
                  y1="142"
                  x2="350"
                  y2="165"
                  stroke={res.conducting ? '#10B981' : '#64748B'}
                  strokeWidth="3"
                />
              </g>
            ) : (
              <line
                x1="350"
                y1="99"
                x2="350"
                y2="165"
                stroke={outWireColor}
                strokeWidth="3"
              />
            )}

            {mode === 'inverter' ? (
              <g>
                <circle cx="350" cy="130" r="5" fill={outWireColor} />
                <line
                  x1="350"
                  y1="130"
                  x2="475"
                  y2="130"
                  stroke={outWireColor}
                  strokeWidth="3"
                />
                <rect
                  x="475"
                  y="108"
                  width="98"
                  height="44"
                  rx="10"
                  fill="#131C2E"
                  stroke={outWireColor}
                  strokeWidth="2"
                />
                <text
                  x="524"
                  y="127"
                  textAnchor="middle"
                  fill={outWireColor}
                  fontSize="12"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  OUT = {res.outputLogic}
                </text>
                <text
                  x="524"
                  y="144"
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  ({res.outputVoltageV.toFixed(1)} V)
                </text>
              </g>
            ) : null}

            {/* Gate Wire */}
            <line
              x1="70"
              y1="195"
              x2="255"
              y2="195"
              stroke={gateWireColor}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <rect
              x="42"
              y="172"
              width="112"
              height="46"
              rx="10"
              fill="#131C2E"
              stroke={gateWireColor}
              strokeWidth="2"
            />
            <text
              x="98"
              y="192"
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="12"
              fontFamily="monospace"
              fontWeight="bold"
            >
              V_gate = {vGateV.toFixed(1)}V
            </text>
            <text
              x="98"
              y="208"
              textAnchor="middle"
              fill={gateWireColor}
              fontSize="11"
              fontFamily="monospace"
            >
              IN = {res.inputLogic}
            </text>

            {/* N-MOSFET Body */}
            <circle
              cx="320"
              cy="195"
              r="42"
              fill="#131C2E"
              stroke={res.conducting ? '#10B981' : '#475569'}
              strokeWidth="2.5"
            />
            <line
              x1="255"
              y1="195"
              x2="294"
              y2="195"
              stroke={gateWireColor}
              strokeWidth="3"
            />
            <line
              x1="294"
              y1="175"
              x2="294"
              y2="215"
              stroke={gateWireColor}
              strokeWidth="4"
            />

            {/* Illuminated Conductive Channel */}
            <line
              x1="306"
              y1="168"
              x2="306"
              y2="222"
              stroke={res.conducting ? '#10B981' : '#334155'}
              strokeWidth={res.conducting ? '6' : '3'}
              strokeDasharray={res.conducting ? undefined : '6 5'}
              className="motion-safe-transition transition-[stroke,stroke-width] duration-150"
            />

            <line
              x1="306"
              y1="175"
              x2="350"
              y2="175"
              stroke={res.conducting ? '#10B981' : '#64748B'}
              strokeWidth="3"
            />
            <line
              x1="350"
              y1="165"
              x2="350"
              y2="175"
              stroke={res.conducting ? '#10B981' : '#64748B'}
              strokeWidth="3"
            />
            <line
              x1="306"
              y1="215"
              x2="350"
              y2="215"
              stroke={res.conducting ? '#10B981' : '#64748B'}
              strokeWidth="3"
            />
            <line
              x1="350"
              y1="215"
              x2="350"
              y2="262"
              stroke={res.conducting ? '#10B981' : '#64748B'}
              strokeWidth="3"
            />
            <line
              x1="326"
              y1="262"
              x2="374"
              y2="262"
              stroke="#94A3B8"
              strokeWidth="3"
            />
            <line
              x1="335"
              y1="270"
              x2="365"
              y2="270"
              stroke="#94A3B8"
              strokeWidth="3"
            />
            <line
              x1="344"
              y1="278"
              x2="356"
              y2="278"
              stroke="#94A3B8"
              strokeWidth="3"
            />
            <text
              x="390"
              y="268"
              fill="#94A3B8"
              fontSize="12"
              fontFamily="monospace"
            >
              GND (0V)
            </text>
          </svg>
        </div>

        {/* Controls & Telemetry */}
        <div className="flex flex-col justify-between space-y-4">
          <div className="space-y-4 rounded-xl border border-slate-800 bg-[#131C2E] p-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor={gateSliderId}
                  className="font-semibold text-slate-200"
                >
                  ولتاژ پایهٔ گیت (V_gate)
                </label>
                <span
                  dir="ltr"
                  className="font-mono font-bold text-emerald-300 tabular-nums"
                >
                  {vGateV.toFixed(2)} V
                </span>
              </div>
              <input
                id={gateSliderId}
                type="range"
                min={0}
                max={5}
                step={0.25}
                value={vGateV}
                onChange={(e) => handleGateChange(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <TactileButton
                dir="ltr"
                onClick={() => handleGateChange(0)}
                className={`flex-1 rounded-xl border px-3 py-2 font-mono text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 ${
                  vGateV === 0
                    ? 'border-slate-400 bg-slate-800 text-white'
                    : 'border-slate-700 bg-[#0B1220] text-slate-300 hover:border-slate-500'
                }`}
              >
                0 V (Logic 0)
              </TactileButton>
              <TactileButton
                dir="ltr"
                onClick={() => handleGateChange(5)}
                className={`flex-1 rounded-xl border px-3 py-2 font-mono text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                  vGateV === 5
                    ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                    : 'border-slate-700 bg-[#0B1220] text-slate-300 hover:border-slate-500'
                }`}
              >
                5 V (Logic 1)
              </TactileButton>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div
              key={`cond-${res.conducting ? 'on' : 'off'}`}
              className="animate-value-pop rounded-xl border border-slate-800 bg-[#0B1220] p-3"
            >
              <div className="text-[11px] text-slate-400">وضعیت کانال</div>
              <div className="mt-1 text-xs font-bold text-white">
                {res.conducting
                  ? 'کانال باز / هادی (ON)'
                  : 'کانال بسته / قطع (OFF)'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-3">
              <div className="text-[11px] text-slate-400">ولتاژ خروجی</div>
              <div
                dir="ltr"
                className="mt-1 font-mono text-sm font-bold text-cyan-300 tabular-nums"
              >
                V_out = {res.outputVoltageV.toFixed(1)} V
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-3">
              <div className="text-[11px] text-slate-400">ورودی منطقی</div>
              <div
                dir="ltr"
                className="mt-1 font-mono text-sm font-bold text-amber-300 tabular-nums"
              >
                inputLogic = {res.inputLogic}
              </div>
            </div>
            <div
              key={`out-${res.outputLogic}`}
              className="animate-value-pop rounded-xl border border-slate-800 bg-[#0B1220] p-3"
            >
              <div className="text-[11px] text-slate-400">خروجی منطقی</div>
              <div
                dir="ltr"
                className="mt-1 font-mono text-sm font-bold text-emerald-300 tabular-nums"
              >
                outputLogic = {res.outputLogic}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#131C2E] p-4">
            <div className="text-xs font-bold text-slate-200">
              آزمون جدول درستی معکوس‌گر (Inverter):
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs">
              <li className="flex items-center justify-between rounded-lg bg-[#0B1220] px-3 py-2">
                <span dir="ltr" className="font-mono text-slate-200">
                  IN = 0 → OUT = 1
                </span>
                <span
                  className={
                    verifiedInverterHighOut
                      ? 'font-bold text-emerald-400'
                      : 'text-slate-500'
                  }
                >
                  {verifiedInverterHighOut ? '✓ تأیید شد' : 'در انتظار'}
                </span>
              </li>
              <li className="flex items-center justify-between rounded-lg bg-[#0B1220] px-3 py-2">
                <span dir="ltr" className="font-mono text-slate-200">
                  IN = 1 → OUT = 0
                </span>
                <span
                  className={
                    verifiedInverterLowOut
                      ? 'font-bold text-emerald-400'
                      : 'text-slate-500'
                  }
                >
                  {verifiedInverterLowOut ? '✓ تأیید شد' : 'در انتظار'}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
