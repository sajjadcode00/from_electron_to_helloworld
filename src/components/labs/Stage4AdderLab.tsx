import { useEffect, useState } from 'react'
import {
  fullAdder,
  halfAdder,
  rippleCarryAdder4Bit,
} from '../../engine/adder.ts'
import type { Bit } from '../../engine/index.ts'
import { SegmentedTabs, type SegmentedTabItem } from '../ui/SegmentedTabs.tsx'
import { TactileButton } from '../ui/TactileButton.tsx'

type AdderTab = 'half' | 'full' | 'ripple4'

interface Stage4AdderLabProps {
  readonly isCompleted: boolean
  readonly onMission: (missionId: string) => void
  readonly onComplete: () => void
}

const ADDER_TABS: readonly SegmentedTabItem<AdderTab>[] = [
  { id: 'half', label: 'نیم‌جمع‌کننده' },
  { id: 'full', label: 'تمام‌جمع‌کننده' },
  { id: 'ripple4', label: 'جمع‌کنندهٔ ۴ بیتی' },
]

function format4Bit(value: number): string {
  return (value & 0x0f).toString(2).padStart(4, '0')
}

function toggleBitIn4Bit(value: number, bitIndex: 0 | 1 | 2 | 3): number {
  return value ^ (1 << bitIndex)
}

export function Stage4AdderLab({
  isCompleted,
  onMission,
  onComplete,
}: Stage4AdderLabProps) {
  const [tab, setTab] = useState<AdderTab>('half')

  const [bitA, setBitA] = useState<Bit>(1)
  const [bitB, setBitB] = useState<Bit>(0)
  const [bitCin, setBitCin] = useState<Bit>(0)

  const [a4, setA4] = useState(5)
  const [b4, setB4] = useState(3)
  const [cin4, setCin4] = useState<Bit>(0)

  const halfRes = halfAdder(bitA, bitB)
  const fullRes = fullAdder(bitA, bitB, bitCin)
  const rippleRes = rippleCarryAdder4Bit(a4, b4, cin4)

  useEffect(() => {
    if (tab === 'half' && halfRes.carry === 1) {
      onMission('half-carry')
    }
    if (tab === 'full' && bitA === 1 && bitB === 1 && bitCin === 1) {
      onMission('full-111')
    }
    if (tab === 'ripple4' && rippleRes.unsignedOverflow) {
      onMission('ripple-cout')
      if (!isCompleted) {
        onComplete()
      }
    }
  }, [
    tab,
    halfRes.carry,
    bitA,
    bitB,
    bitCin,
    rippleRes.unsignedOverflow,
    isCompleted,
    onMission,
    onComplete,
  ])

  const msbFirstStages = [...rippleRes.stages].reverse()

  return (
    <section
      aria-label="آزمایشگاه مرحلهٔ چهارم: جمع‌کننده‌های دودویی"
      className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A] text-slate-100 shadow-sm"
    >
      {/* Header & Sliding Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#131C2E] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-amber-400"
          />
          <h2 className="text-sm font-bold text-white sm:text-base">
            آزمایشگاه جمع دودویی و Carry
          </h2>
        </div>

        <div className="w-full sm:w-88">
          <SegmentedTabs
            ariaLabel="بخش‌های جمع‌کننده"
            items={ADDER_TABS}
            value={tab}
            onChange={setTab}
            pillClassName={tab === 'ripple4' ? 'bg-emerald-600' : 'bg-cyan-600'}
          />
        </div>
      </div>

      {tab !== 'ripple4' ? (
        <div className="grid gap-6 p-5 lg:grid-cols-[1.2fr_1fr] lg:p-6">
          <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-4">
            <svg
              viewBox="0 0 560 240"
              className="h-auto w-full select-none"
              role="img"
              aria-label={
                tab === 'half'
                  ? 'شماتیک نیم‌جمع‌کننده با گیت XOR و AND'
                  : 'شماتیک تمام‌جمع‌کننده با دو نیم‌جمع‌کننده و گیت OR'
              }
            >
              <line
                x1="75"
                y1="70"
                x2="210"
                y2="70"
                stroke={bitA === 1 ? '#10B981' : '#475569'}
                strokeWidth="3.5"
              />
              <text
                x="45"
                y="75"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                A={bitA}
              </text>

              <line
                x1="75"
                y1="130"
                x2="210"
                y2="130"
                stroke={bitB === 1 ? '#10B981' : '#475569'}
                strokeWidth="3.5"
              />
              <text
                x="45"
                y="135"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                B={bitB}
              </text>

              {tab === 'full' ? (
                <>
                  <line
                    x1="75"
                    y1="190"
                    x2="210"
                    y2="190"
                    stroke={bitCin === 1 ? '#F59E0B' : '#475569'}
                    strokeWidth="3.5"
                  />
                  <text
                    x="45"
                    y="195"
                    textAnchor="middle"
                    fill="#F59E0B"
                    fontSize="13"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    Cin={bitCin}
                  </text>
                </>
              ) : null}

              <rect
                x="210"
                y="45"
                width="170"
                height={tab === 'full' ? 165 : 120}
                rx="14"
                fill="#131C2E"
                stroke="#38BDF8"
                strokeWidth="2.5"
              />
              <text
                x="295"
                y={tab === 'full' ? 115 : 95}
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {tab === 'half' ? 'HALF ADDER' : 'FULL ADDER'}
              </text>
              <text
                x="295"
                y={tab === 'full' ? 140 : 120}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="11"
                fontFamily="monospace"
              >
                {tab === 'half'
                  ? 'Sum=A⊕B | C=A·B'
                  : 'Sum=A⊕B⊕Cin | Cout'}
              </text>

              <line
                x1="380"
                y1="85"
                x2="475"
                y2="85"
                stroke={
                  (tab === 'half' ? halfRes.sum : fullRes.sum) === 1
                    ? '#10B981'
                    : '#475569'
                }
                strokeWidth="3.5"
              />
              <text
                x="512"
                y="90"
                textAnchor="middle"
                fill="#34D399"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                Sum={tab === 'half' ? halfRes.sum : fullRes.sum}
              </text>

              <line
                x1="380"
                y1="145"
                x2="475"
                y2="145"
                stroke={
                  (tab === 'half' ? halfRes.carry : fullRes.carry) === 1
                    ? '#F59E0B'
                    : '#475569'
                }
                strokeWidth="3.5"
              />
              <text
                x="512"
                y="150"
                textAnchor="middle"
                fill="#F59E0B"
                fontSize="14"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {tab === 'half' ? 'Carry' : 'Cout'}=
                {tab === 'half' ? halfRes.carry : fullRes.carry}
              </text>
            </svg>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-800 bg-[#131C2E] p-4">
            <div className="text-xs font-bold text-slate-200">
              کلیدهای ۱ بیتی را بزنید:
            </div>
            <div className="flex flex-wrap gap-2.5">
              <TactileButton
                key={`a-${bitA}`}
                dir="ltr"
                onClick={() => setBitA((p) => (p === 1 ? 0 : 1))}
                className={`animate-value-pop flex-1 rounded-xl border px-3 py-2.5 font-mono text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                  bitA === 1
                    ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                    : 'border-slate-700 bg-[#0B1220] text-slate-300'
                }`}
              >
                A = {bitA}
              </TactileButton>
              <TactileButton
                key={`b-${bitB}`}
                dir="ltr"
                onClick={() => setBitB((p) => (p === 1 ? 0 : 1))}
                className={`animate-value-pop flex-1 rounded-xl border px-3 py-2.5 font-mono text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                  bitB === 1
                    ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                    : 'border-slate-700 bg-[#0B1220] text-slate-300'
                }`}
              >
                B = {bitB}
              </TactileButton>
              {tab === 'full' ? (
                <TactileButton
                  key={`cin-${bitCin}`}
                  dir="ltr"
                  onClick={() => setBitCin((p) => (p === 1 ? 0 : 1))}
                  className={`animate-value-pop flex-1 rounded-xl border px-3 py-2.5 font-mono text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                    bitCin === 1
                      ? 'border-amber-400 bg-amber-950 text-amber-200'
                      : 'border-slate-700 bg-[#0B1220] text-slate-300'
                  }`}
                >
                  Cin = {bitCin}
                </TactileButton>
              ) : null}
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-4 text-center">
              <div className="text-xs text-slate-400">معادلهٔ دودویی فعلی</div>
              <div
                dir="ltr"
                className="mt-2 font-mono text-lg font-bold text-white tabular-nums"
              >
                {tab === 'half'
                  ? `${bitA} + ${bitB} = ${halfRes.carry}${halfRes.sum} (${bitA + bitB})`
                  : `${bitA} + ${bitB} + ${bitCin} = ${fullRes.carry}${fullRes.sum} (${bitA + bitB + bitCin})`}
              </div>
            </div>

            <div className="flex justify-end">
              <TactileButton
                onClick={() =>
                  setTab(tab === 'half' ? 'full' : 'ripple4')
                }
                className="rounded-xl border border-cyan-500/40 bg-cyan-950/50 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-950"
              >
                {tab === 'half'
                  ? 'مرحلهٔ بعد: تمام‌جمع‌کننده'
                  : 'مرحلهٔ بعد: جمع‌کنندهٔ ۴ بیتی'}
              </TactileButton>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5 p-5 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#131C2E] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <TactileButton
                dir="ltr"
                onClick={() => {
                  setA4(5)
                  setB4(3)
                  setCin4(0)
                }}
                className="rounded-lg border border-slate-600 bg-[#0B1220] px-3 py-1.5 font-mono text-xs font-semibold text-slate-200 hover:border-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                5 + 3 = 8
              </TactileButton>
              <TactileButton
                dir="ltr"
                onClick={() => {
                  setA4(15)
                  setB4(1)
                  setCin4(0)
                }}
                className="rounded-lg border border-amber-500/60 bg-amber-950/50 px-3 py-1.5 font-mono text-xs font-bold text-amber-200 hover:bg-amber-950/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              >
                15 + 1 = 0 (Cout=1)
              </TactileButton>
              <TactileButton
                dir="ltr"
                onClick={() => setCin4((p) => (p === 1 ? 0 : 1))}
                className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                  cin4 === 1
                    ? 'border-amber-400 bg-amber-950 text-amber-200'
                    : 'border-slate-700 bg-[#0B1220] text-slate-300'
                }`}
              >
                Cin = {cin4}
              </TactileButton>
            </div>

            <div
              dir="ltr"
              className="font-mono text-sm font-bold text-white tabular-nums sm:text-base"
            >
              {format4Bit(rippleRes.aValue)} ({rippleRes.aValue}) +{' '}
              {format4Bit(rippleRes.bValue)} ({rippleRes.bValue})
              {cin4 === 1 ? ' + 1' : ''} ={' '}
              <span className="text-emerald-300">
                {format4Bit(rippleRes.sum)} ({rippleRes.sum})
              </span>
              {rippleRes.cout === 1 ? (
                <span className="animate-value-pop ml-2 inline-block rounded-md bg-amber-500/20 px-2 py-0.5 text-amber-300">
                  Cout = 1
                </span>
              ) : null}
            </div>
          </div>

          {rippleRes.unsignedOverflow ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-amber-500/50 bg-amber-950/40 px-4 py-2.5 text-xs font-semibold text-amber-200"
            >
              موج Carry به سرریز ۴ بیتی رسید!{' '}
              <span dir="ltr" className="font-mono">
                Cout = 1
              </span>{' '}
              (مقدار ۵ بیتی واقعی برابر{' '}
              <span dir="ltr" className="font-mono">
                {rippleRes.total5Bit}
              </span>{' '}
              است).
            </div>
          ) : null}

          <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                روی بیت‌های A و B بزنید تا موج Carry از راست (Bit 0) به چپ (Bit
                3) جاری شود
              </span>
              <span dir="ltr" className="font-mono text-amber-300">
                MSB (Bit 3) ← LSB (Bit 0)
              </span>
            </div>

            <div dir="ltr" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {msbFirstStages.map((stage) => (
                <div
                  key={stage.bitIndex}
                  className="flex flex-col items-center rounded-xl border border-slate-800 bg-[#131C2E] p-3 font-mono tabular-nums"
                >
                  <div className="text-[11px] font-semibold text-slate-400">
                    Bit {stage.bitIndex}
                  </div>

                  <div className="mt-2 flex w-full gap-1.5">
                    <TactileButton
                      aria-label={`تغییر بیت A${stage.bitIndex}`}
                      onClick={() =>
                        setA4((prev) => toggleBitIn4Bit(prev, stage.bitIndex))
                      }
                      className={`flex-1 rounded-lg border py-1.5 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                        stage.a === 1
                          ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                          : 'border-slate-700 bg-[#0B1220] text-slate-400'
                      }`}
                    >
                      A{stage.bitIndex}:{stage.a}
                    </TactileButton>
                    <TactileButton
                      aria-label={`تغییر بیت B${stage.bitIndex}`}
                      onClick={() =>
                        setB4((prev) => toggleBitIn4Bit(prev, stage.bitIndex))
                      }
                      className={`flex-1 rounded-lg border py-1.5 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                        stage.b === 1
                          ? 'border-cyan-400 bg-cyan-950 text-cyan-200'
                          : 'border-slate-700 bg-[#0B1220] text-slate-400'
                      }`}
                    >
                      B{stage.bitIndex}:{stage.b}
                    </TactileButton>
                  </div>

                  <div
                    style={{ transitionDelay: `${stage.bitIndex * 90}ms` }}
                    className={`motion-safe-transition mt-3 w-full rounded-lg border px-2 py-2.5 text-center transition-colors duration-200 ${
                      stage.cout === 1
                        ? 'border-amber-400/80 bg-amber-950/30'
                        : 'border-slate-700 bg-[#0B1220]'
                    }`}
                  >
                    <div className="text-[11px] text-slate-400">
                      FA{stage.bitIndex}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px]">
                      <span
                        className={
                          stage.cout === 1
                            ? 'font-bold text-amber-300'
                            : 'text-slate-500'
                        }
                      >
                        Cout:{stage.cout}
                      </span>
                      <span
                        className={
                          stage.cin === 1
                            ? 'font-bold text-amber-300'
                            : 'text-slate-500'
                        }
                      >
                        Cin:{stage.cin}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{ transitionDelay: `${stage.bitIndex * 90}ms` }}
                    className={`motion-safe-transition mt-2.5 w-full rounded-lg border py-1.5 text-center text-sm font-bold transition-colors duration-200 ${
                      stage.sum === 1
                        ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-300'
                        : 'border-slate-800 bg-[#0B1220] text-slate-400'
                    }`}
                  >
                    S{stage.bitIndex} = {stage.sum}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
