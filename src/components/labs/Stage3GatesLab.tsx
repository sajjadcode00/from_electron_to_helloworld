import { useEffect, useState } from 'react'
import {
  NAND_AND_PRESET,
  NAND_NOT_PRESET,
  NAND_OR_PRESET,
  evalGate,
  evaluateGateDag,
  verifyNandOnlySolution,
  type GateCircuitGraph,
} from '../../engine/gates.ts'
import type { Bit } from '../../engine/index.ts'
import { playClick, playWireSnap } from '../../state/sound.ts'
import { SegmentedTabs, type SegmentedTabItem } from '../ui/SegmentedTabs.tsx'
import { TactileButton } from '../ui/TactileButton.tsx'

type ChallengeTarget = 'NOT' | 'AND' | 'OR'

interface Stage3GatesLabProps {
  readonly isCompleted: boolean
  readonly onMission: (missionId: string) => void
  readonly onComplete: () => void
}

interface BuilderGate {
  readonly id: string
  readonly in0: string | null
  readonly in1: string | null
}

interface ChallengeBuilderState {
  readonly gates: readonly BuilderGate[]
  readonly outputSource: string | null
}

type SelectedPin =
  | { readonly kind: 'source'; readonly id: string }
  | {
      readonly kind: 'target'
      readonly gateId: string | 'OUT'
      readonly slot: 0 | 1
    }
  | null

interface PingPoint {
  readonly id: number
  readonly x: number
  readonly y: number
}

const MAX_GATES = 4

const GATE_COORDS: readonly { readonly x: number; readonly y: number }[] = [
  { x: 255, y: 78 },
  { x: 255, y: 202 },
  { x: 405, y: 112 },
  { x: 405, y: 215 },
]

function createEmptyBuilder(target: ChallengeTarget): ChallengeBuilderState {
  if (target === 'NOT') {
    return {
      gates: [{ id: 'G1', in0: null, in1: null }],
      outputSource: null,
    }
  }
  return {
    gates: [
      { id: 'G1', in0: null, in1: null },
      { id: 'G2', in0: null, in1: null },
    ],
    outputSource: null,
  }
}

function presetToBuilder(target: ChallengeTarget): ChallengeBuilderState {
  const preset =
    target === 'NOT'
      ? NAND_NOT_PRESET
      : target === 'AND'
        ? NAND_AND_PRESET
        : NAND_OR_PRESET

  const idMap = new Map<string, string>()
  preset.nodes.forEach((node, idx) => {
    idMap.set(node.id, `G${idx + 1}`)
  })

  const gates: BuilderGate[] = preset.nodes.map((node, idx) => ({
    id: `G${idx + 1}`,
    in0: idMap.get(node.inputs[0]) ?? node.inputs[0],
    in1: idMap.get(node.inputs[1]) ?? node.inputs[1],
  }))

  return {
    gates,
    outputSource: idMap.get(preset.output) ?? preset.output,
  }
}

function getSourceCoord(
  sourceId: string,
  target: ChallengeTarget,
  gates: readonly BuilderGate[],
): { readonly x: number; readonly y: number } {
  if (sourceId === 'A') {
    return { x: 86, y: target === 'NOT' ? 145 : 95 }
  }
  if (sourceId === 'B') {
    return { x: 86, y: 195 }
  }
  const idx = gates.findIndex((g) => g.id === sourceId)
  const pos = GATE_COORDS[idx] ?? GATE_COORDS[0]
  return { x: pos.x + 48, y: pos.y }
}

function getTargetCoord(
  gateId: string | 'OUT',
  slot: 0 | 1,
  gates: readonly BuilderGate[],
): { readonly x: number; readonly y: number } {
  if (gateId === 'OUT') {
    return { x: 540, y: 145 }
  }
  const idx = gates.findIndex((g) => g.id === gateId)
  const pos = GATE_COORDS[idx] ?? GATE_COORDS[0]
  return {
    x: pos.x - 42,
    y: slot === 0 ? pos.y - 14 : pos.y + 14,
  }
}

function buildGraph(
  target: ChallengeTarget,
  builder: ChallengeBuilderState,
): { readonly ready: boolean; readonly graph: GateCircuitGraph | null } {
  if (!builder.outputSource) {
    return { ready: false, graph: null }
  }
  for (const gate of builder.gates) {
    if (!gate.in0 || !gate.in1) {
      return { ready: false, graph: null }
    }
  }
  return {
    ready: true,
    graph: {
      inputs: target === 'NOT' ? ['A'] : ['A', 'B'],
      nodes: builder.gates.map((g) => ({
        id: g.id,
        gate: 'NAND',
        inputs: [g.in0!, g.in1!],
      })),
      output: builder.outputSource,
    },
  }
}

export function Stage3GatesLab({
  isCompleted,
  onMission,
  onComplete,
}: Stage3GatesLabProps) {
  const [target, setTarget] = useState<ChallengeTarget>('NOT')
  const [inputA, setInputA] = useState<Bit>(0)
  const [inputB, setInputB] = useState<Bit>(0)
  const [selectedPin, setSelectedPin] = useState<SelectedPin>(null)
  const [ping, setPing] = useState<PingPoint | null>(null)
  const [builders, setBuilders] = useState<
    Readonly<Record<ChallengeTarget, ChallengeBuilderState>>
  >(() => ({
    NOT: createEmptyBuilder('NOT'),
    AND: createEmptyBuilder('AND'),
    OR: createEmptyBuilder('OR'),
  }))
  const [solvedTargets, setSolvedTargets] = useState<
    Readonly<Record<ChallengeTarget, boolean>>
  >({
    NOT: false,
    AND: false,
    OR: false,
  })
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null)

  const currentBuilder = builders[target]
  const primaryInputs: readonly string[] = target === 'NOT' ? ['A'] : ['A', 'B']
  const inputValues: Readonly<Record<string, Bit>> =
    target === 'NOT' ? { A: inputA } : { A: inputA, B: inputB }

  const { ready, graph } = buildGraph(target, currentBuilder)
  const liveEval =
    ready && graph
      ? evaluateGateDag(graph, inputValues, { allowedGates: ['NAND'] })
      : null
  const verification =
    ready && graph ? verifyNandOnlySolution(target, graph) : null

  const allSolved = solvedTargets.NOT && solvedTargets.AND && solvedTargets.OR

  useEffect(() => {
    if (solvedTargets.NOT) onMission('nand-not')
    if (solvedTargets.AND) onMission('nand-and')
    if (solvedTargets.OR) onMission('nand-or')
    if (allSolved && !isCompleted) {
      onComplete()
    }
  }, [solvedTargets, allSolved, isCompleted, onMission, onComplete])

  const updateCurrentBuilder = (
    updater: (prev: ChallengeBuilderState) => ChallengeBuilderState,
  ) => {
    setBuilders((prev) => ({
      ...prev,
      [target]: updater(prev[target]),
    }))
    setVerifyFeedback(null)
  }

  const connectPins = (
    sourceId: string,
    targetGateId: string | 'OUT',
    slot: 0 | 1,
  ) => {
    playWireSnap()
    const coord = getTargetCoord(targetGateId, slot, currentBuilder.gates)
    setPing({ id: Date.now(), x: coord.x, y: coord.y })

    updateCurrentBuilder((prev) => {
      if (targetGateId === 'OUT') {
        return { ...prev, outputSource: sourceId }
      }
      return {
        ...prev,
        gates: prev.gates.map((g) => {
          if (g.id !== targetGateId) {
            return g
          }
          return slot === 0 ? { ...g, in0: sourceId } : { ...g, in1: sourceId }
        }),
      }
    })
    setSelectedPin(null)
  }

  const handleSourcePinClick = (sourceId: string) => {
    if (selectedPin?.kind === 'target') {
      connectPins(sourceId, selectedPin.gateId, selectedPin.slot)
      return
    }
    playClick()
    if (selectedPin?.kind === 'source' && selectedPin.id === sourceId) {
      setSelectedPin(null)
      return
    }
    setSelectedPin({ kind: 'source', id: sourceId })
  }

  const handleTargetPinClick = (gateId: string | 'OUT', slot: 0 | 1) => {
    if (selectedPin?.kind === 'source') {
      connectPins(selectedPin.id, gateId, slot)
      return
    }
    playClick()
    if (
      selectedPin?.kind === 'target' &&
      selectedPin.gateId === gateId &&
      selectedPin.slot === slot
    ) {
      setSelectedPin(null)
      return
    }
    setSelectedPin({ kind: 'target', gateId, slot })
  }

  const disconnectTarget = (gateId: string | 'OUT', slot: 0 | 1) => {
    playClick()
    updateCurrentBuilder((prev) => {
      if (gateId === 'OUT') {
        return { ...prev, outputSource: null }
      }
      return {
        ...prev,
        gates: prev.gates.map((g) => {
          if (g.id !== gateId) {
            return g
          }
          return slot === 0 ? { ...g, in0: null } : { ...g, in1: null }
        }),
      }
    })
  }

  const handleAddGate = () => {
    if (currentBuilder.gates.length >= MAX_GATES) {
      return
    }
    const nextNum = currentBuilder.gates.length + 1
    const nextId = `G${nextNum}`
    updateCurrentBuilder((prev) => ({
      ...prev,
      gates: [...prev.gates, { id: nextId, in0: null, in1: null }],
    }))
  }

  const handleRemoveLastGate = () => {
    if (currentBuilder.gates.length <= 1) {
      return
    }
    const removedId = currentBuilder.gates[currentBuilder.gates.length - 1].id
    updateCurrentBuilder((prev) => ({
      gates: prev.gates.slice(0, -1).map((g) => ({
        ...g,
        in0: g.in0 === removedId ? null : g.in0,
        in1: g.in1 === removedId ? null : g.in1,
      })),
      outputSource: prev.outputSource === removedId ? null : prev.outputSource,
    }))
    setSelectedPin(null)
  }

  const handleVerifyTruthTable = () => {
    if (!ready || !graph) {
      setVerifyFeedback(
        'ابتدا تمام ورودی‌های گیت‌ها و خروجی OUT را سیم‌کشی کنید.',
      )
      return
    }
    if (!verification) {
      return
    }
    if (!verification.ok) {
      setVerifyFeedback(
        verification.error === 'cycle_detected'
          ? 'حلقهٔ بازخورد (Cycle) در مدار وجود دارد! روی سیم قرمز کلیک کنید تا قطع شود.'
          : (verification.message ?? 'خطا در بررسی مدار.'),
      )
      return
    }
    if (verification.passed) {
      setSolvedTargets((prev) => ({ ...prev, [target]: true }))
      setVerifyFeedback(
        `عالی! مدار شما تمام ${verification.totalRows} سطر جدول درستی ${target} را فقط با NAND پاس کرد.`,
      )
    } else {
      setVerifyFeedback(
        `${verification.matchedRows} از ${verification.totalRows} سطر درست بود. سطرهای قرمز جدول را بررسی کنید.`,
      )
    }
  }

  const challengeTabs: readonly SegmentedTabItem<ChallengeTarget>[] = [
    { id: 'NOT', label: `ساخت NOT ${solvedTargets.NOT ? '✓' : ''}` },
    { id: 'AND', label: `ساخت AND ${solvedTargets.AND ? '✓' : ''}` },
    { id: 'OR', label: `ساخت OR ${solvedTargets.OR ? '✓' : ''}` },
  ]

  const wireList: {
    readonly key: string
    readonly from: string
    readonly toGate: string | 'OUT'
    readonly slot: 0 | 1
  }[] = []
  for (const g of currentBuilder.gates) {
    if (g.in0) {
      wireList.push({ key: `${g.id}-0`, from: g.in0, toGate: g.id, slot: 0 })
    }
    if (g.in1) {
      wireList.push({ key: `${g.id}-1`, from: g.in1, toGate: g.id, slot: 1 })
    }
  }
  if (currentBuilder.outputSource) {
    wireList.push({
      key: 'OUT-0',
      from: currentBuilder.outputSource,
      toGate: 'OUT',
      slot: 0,
    })
  }

  const isCycleError =
    liveEval !== null && !liveEval.ok && liveEval.error === 'cycle_detected'

  const truthRows = (() => {
    const n = primaryInputs.length
    const total = 1 << n
    const rows: {
      readonly a: Bit
      readonly b?: Bit
      readonly expected: Bit
      readonly actual: Bit | null
    }[] = []

    for (let mask = 0; mask < total; mask++) {
      const a: Bit = n === 1 ? (mask === 1 ? 1 : 0) : (mask >> 1) & 1 ? 1 : 0
      const b: Bit | undefined = n === 2 ? (mask & 1 ? 1 : 0) : undefined
      const rowInputs: Record<string, Bit> =
        n === 1 ? { A: a } : { A: a, B: b ?? 0 }
      const expected = evalGate(target, n === 1 ? [a] : [a, b ?? 0])
      let actual: Bit | null = null
      if (ready && graph) {
        const res = evaluateGateDag(graph, rowInputs, {
          allowedGates: ['NAND'],
        })
        if (res.ok) {
          actual = res.outputValue
        }
      }
      rows.push({ a, b, expected, actual })
    }
    return rows
  })()

  return (
    <section
      aria-label="آزمایشگاه مرحلهٔ سوم: گیت‌های منطقی و همه‌کارگی NAND"
      className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A] text-slate-100 shadow-sm"
    >
      {/* Top Sub-Challenge Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#131C2E] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-emerald-400"
          />
          <h2 className="text-sm font-bold text-white sm:text-base">
            سازندهٔ مدار فقط با گیت NAND
          </h2>
        </div>

        <div className="w-full sm:w-80">
          <SegmentedTabs
            ariaLabel="انتخاب گیت هدف"
            items={challengeTabs}
            value={target}
            onChange={(next) => {
              setTarget(next)
              setSelectedPin(null)
              setVerifyFeedback(null)
            }}
            pillClassName="bg-emerald-600"
          />
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0B1220] px-5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <TactileButton
            disabled={currentBuilder.gates.length >= MAX_GATES}
            onClick={handleAddGate}
            className="rounded-lg border border-slate-600 bg-[#131C2E] px-3 py-1.5 font-semibold text-slate-100 hover:border-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:opacity-40"
          >
            + افزودن گیت NAND ({currentBuilder.gates.length}/{MAX_GATES})
          </TactileButton>
          <TactileButton
            disabled={currentBuilder.gates.length <= 1}
            onClick={handleRemoveLastGate}
            className="rounded-lg border border-slate-700 bg-[#131C2E] px-2.5 py-1.5 text-slate-300 hover:border-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 disabled:opacity-40"
          >
            حذف آخرین گیت
          </TactileButton>
          <TactileButton
            onClick={() => {
              playWireSnap()
              updateCurrentBuilder(() => presetToBuilder(target))
            }}
            className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-950/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            بارگذاری راهنمای گام
          </TactileButton>
          <TactileButton
            onClick={() => {
              updateCurrentBuilder(() => createEmptyBuilder(target))
              setSelectedPin(null)
            }}
            className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-slate-400 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
          >
            پاک کردن سیم‌ها
          </TactileButton>
        </div>

        <TactileButton
          onClick={handleVerifyTruthTable}
          className="rounded-xl bg-emerald-600 px-4 py-1.5 font-bold text-white hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
        >
          بررسی جدول درستی
        </TactileButton>
      </div>

      <div className="grid gap-6 p-5 lg:grid-cols-[1.45fr_1fr] lg:p-6">
        {/* SVG Touch-Friendly DAG Wire Builder */}
        <div className="space-y-3">
          <div className="text-xs text-slate-300">
            {selectedPin
              ? selectedPin.kind === 'source'
                ? `خروجی ${selectedPin.id} انتخاب شد — حالا روی یک پایهٔ ورودی یا OUT بزنید.`
                : 'پایهٔ ورودی انتخاب شد — حالا روی یک خروجی (A، B یا گیت) بزنید.'
              : 'روی یک خروجی کلیک کنید و سپس روی ورودی مقصد کلیک کنید (برای قطع سیم، روی خود سیم بزنید).'}
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-3">
            <svg
              viewBox="0 0 600 290"
              className="h-auto w-full select-none"
              role="img"
              aria-label={`محیط سیم‌کشی گیت‌های NAND برای ساخت ${target}`}
            >
              {/* Wires */}
              {wireList.map((wire) => {
                const start = getSourceCoord(
                  wire.from,
                  target,
                  currentBuilder.gates,
                )
                const end = getTargetCoord(
                  wire.toGate,
                  wire.slot,
                  currentBuilder.gates,
                )
                const midX = (start.x + end.x) / 2
                const d = `M ${start.x} ${start.y} C ${midX} ${start.y}, ${midX} ${end.y}, ${end.x} ${end.y}`
                const bitVal =
                  liveEval && liveEval.ok ? liveEval.values[wire.from] : undefined
                const strokeColor = isCycleError
                  ? '#EF4444'
                  : bitVal === 1
                    ? '#10B981'
                    : bitVal === 0
                      ? '#475569'
                      : '#22D3EE'

                return (
                  <g key={wire.key}>
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth="16"
                      className="cursor-pointer"
                      onClick={() => disconnectTarget(wire.toGate, wire.slot)}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      className={`pointer-events-none ${isCycleError ? 'animate-pulse-warning' : ''}`}
                    />
                  </g>
                )
              })}

              {/* Primary Input Pins */}
              {primaryInputs.map((inp) => {
                const val = inp === 'A' ? inputA : inputB
                const y = inp === 'A' ? (target === 'NOT' ? 145 : 95) : 195
                const isSelected =
                  selectedPin?.kind === 'source' && selectedPin.id === inp

                return (
                  <g key={inp} transform={`translate(24, ${y - 22})`}>
                    <g
                      role="button"
                      tabIndex={0}
                      aria-label={`تغییر ورودی ${inp} (مقدار فعلی ${val})`}
                      onClick={() => {
                        playClick()
                        if (inp === 'A') {
                          setInputA((p) => (p === 1 ? 0 : 1))
                        } else {
                          setInputB((p) => (p === 1 ? 0 : 1))
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          playClick()
                          if (inp === 'A') {
                            setInputA((p) => (p === 1 ? 0 : 1))
                          } else {
                            setInputB((p) => (p === 1 ? 0 : 1))
                          }
                        }
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x="0"
                        y="0"
                        width="48"
                        height="44"
                        rx="10"
                        fill={val === 1 ? '#064E3B' : '#1E293B'}
                        stroke={val === 1 ? '#10B981' : '#64748B'}
                        strokeWidth="2"
                      />
                      <text
                        x="24"
                        y="19"
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="12"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        {inp}
                      </text>
                      <text
                        x="24"
                        y="35"
                        textAnchor="middle"
                        fill={val === 1 ? '#34D399' : '#94A3B8'}
                        fontSize="12"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        {val}
                      </text>
                    </g>

                    <circle
                      cx="62"
                      cy="22"
                      r="11"
                      role="button"
                      tabIndex={0}
                      aria-label={`انتخاب پایهٔ خروجی ${inp}`}
                      onClick={() => handleSourcePinClick(inp)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          handleSourcePinClick(inp)
                        }
                      }}
                      className="cursor-pointer"
                      fill={
                        isSelected
                          ? '#F59E0B'
                          : val === 1
                            ? '#10B981'
                            : '#334155'
                      }
                      stroke="#F8FAFC"
                      strokeWidth="2"
                    />
                  </g>
                )
              })}

              {/* NAND Gates */}
              {currentBuilder.gates.map((gate, idx) => {
                const pos = GATE_COORDS[idx] ?? GATE_COORDS[0]
                const outSelected =
                  selectedPin?.kind === 'source' && selectedPin.id === gate.id
                const in0Selected =
                  selectedPin?.kind === 'target' &&
                  selectedPin.gateId === gate.id &&
                  selectedPin.slot === 0
                const in1Selected =
                  selectedPin?.kind === 'target' &&
                  selectedPin.gateId === gate.id &&
                  selectedPin.slot === 1
                const gateOutVal =
                  liveEval && liveEval.ok ? liveEval.values[gate.id] : undefined

                return (
                  <g key={gate.id} transform={`translate(${pos.x}, ${pos.y})`}>
                    <rect
                      x="-36"
                      y="-28"
                      width="72"
                      height="56"
                      rx="12"
                      fill="#131C2E"
                      stroke={isCycleError ? '#EF4444' : '#38BDF8'}
                      strokeWidth="2"
                    />
                    <circle
                      cx="40"
                      cy="0"
                      r="5"
                      fill="#131C2E"
                      stroke="#38BDF8"
                      strokeWidth="2"
                    />
                    <text
                      x="0"
                      y="-4"
                      textAnchor="middle"
                      fill="#F8FAFC"
                      fontSize="12"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      NAND
                    </text>
                    <text
                      x="0"
                      y="13"
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {gate.id}
                      {gateOutVal !== undefined ? ` = ${gateOutVal}` : ''}
                    </text>

                    <circle
                      cx="-42"
                      cy="-14"
                      r="10"
                      role="button"
                      tabIndex={0}
                      aria-label={`ورودی اول ${gate.id}`}
                      onClick={() => handleTargetPinClick(gate.id, 0)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          handleTargetPinClick(gate.id, 0)
                        }
                      }}
                      className="cursor-pointer"
                      fill={
                        in0Selected
                          ? '#F59E0B'
                          : gate.in0
                            ? '#22D3EE'
                            : '#1E293B'
                      }
                      stroke="#F8FAFC"
                      strokeWidth="2"
                    />

                    <circle
                      cx="-42"
                      cy="14"
                      r="10"
                      role="button"
                      tabIndex={0}
                      aria-label={`ورودی دوم ${gate.id}`}
                      onClick={() => handleTargetPinClick(gate.id, 1)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          handleTargetPinClick(gate.id, 1)
                        }
                      }}
                      className="cursor-pointer"
                      fill={
                        in1Selected
                          ? '#F59E0B'
                          : gate.in1
                            ? '#22D3EE'
                            : '#1E293B'
                      }
                      stroke="#F8FAFC"
                      strokeWidth="2"
                    />

                    <circle
                      cx="48"
                      cy="0"
                      r="10"
                      role="button"
                      tabIndex={0}
                      aria-label={`خروجی ${gate.id}`}
                      onClick={() => handleSourcePinClick(gate.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          handleSourcePinClick(gate.id)
                        }
                      }}
                      className="cursor-pointer"
                      fill={
                        outSelected
                          ? '#F59E0B'
                          : gateOutVal === 1
                            ? '#10B981'
                            : '#334155'
                      }
                      stroke="#F8FAFC"
                      strokeWidth="2"
                    />
                  </g>
                )
              })}

              {/* Output Sink Pin */}
              <g transform="translate(540, 145)">
                <circle
                  cx="0"
                  cy="0"
                  r="11"
                  role="button"
                  tabIndex={0}
                  aria-label="پایهٔ خروجی نهایی مدار (OUT)"
                  onClick={() => handleTargetPinClick('OUT', 0)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleTargetPinClick('OUT', 0)
                    }
                  }}
                  className="cursor-pointer"
                  fill={
                    selectedPin?.kind === 'target' &&
                    selectedPin.gateId === 'OUT'
                      ? '#F59E0B'
                      : currentBuilder.outputSource
                        ? '#22D3EE'
                        : '#1E293B'
                  }
                  stroke="#F8FAFC"
                  strokeWidth="2"
                />
                <rect
                  x="16"
                  y="-22"
                  width="38"
                  height="44"
                  rx="8"
                  fill={
                    liveEval?.ok && liveEval.outputValue === 1
                      ? '#064E3B'
                      : '#131C2E'
                  }
                  stroke={
                    liveEval?.ok && liveEval.outputValue === 1
                      ? '#10B981'
                      : '#64748B'
                  }
                  strokeWidth="2"
                />
                <text
                  x="35"
                  y="-4"
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  OUT
                </text>
                <text
                  x="35"
                  y="14"
                  textAnchor="middle"
                  fill={
                    liveEval?.ok && liveEval.outputValue === 1
                      ? '#34D399'
                      : '#F8FAFC'
                  }
                  fontSize="13"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {liveEval?.ok ? liveEval.outputValue : '?'}
                </text>
              </g>

              {/* Contact Snap Ping Ring */}
              {ping ? (
                <circle
                  key={ping.id}
                  cx={ping.x}
                  cy={ping.y}
                  r="11"
                  fill="none"
                  stroke="#22D3EE"
                  strokeWidth="2.5"
                  onAnimationEnd={() => setPing(null)}
                  className="animate-pin-ping pointer-events-none"
                />
              ) : null}
            </svg>
          </div>

          {isCycleError || verifyFeedback ? (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-xl border px-3.5 py-2.5 text-xs leading-6 ${
                isCycleError || (verification && !verification.passed)
                  ? 'border-rose-500/50 bg-rose-950/60 text-rose-200'
                  : verification?.passed
                    ? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-200'
                    : 'border-amber-500/50 bg-amber-950/50 text-amber-200'
              }`}
            >
              {isCycleError
                ? 'حلقهٔ بازخورد (Cycle) شناسایی شد! در مدار ترکیبی خروجی نباید به ورودی گیت‌های قبلی برگردد. روی سیم قرمز کلیک کنید تا قطع شود.'
                : verifyFeedback}
            </div>
          ) : null}
        </div>

        {/* Live Truth Table */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#131C2E] p-4">
            <h3 className="text-sm font-bold text-white">
              جدول درستی زنده (هدف:{' '}
              <span dir="ltr" className="font-mono text-emerald-300">
                {target}
              </span>
              )
            </h3>

            <div className="mt-3 overflow-x-auto">
              <table
                dir="ltr"
                className="w-full border-collapse text-center font-mono text-xs tabular-nums"
              >
                <thead>
                  <tr className="border-b border-slate-700 text-slate-400">
                    <th className="px-2 py-2">A</th>
                    {target !== 'NOT' ? <th className="px-2 py-2">B</th> : null}
                    <th className="px-2 py-2 text-amber-300">Expected</th>
                    <th className="px-2 py-2 text-cyan-300">Circuit</th>
                    <th className="px-2 py-2">State</th>
                  </tr>
                </thead>
                <tbody>
                  {truthRows.map((row, idx) => {
                    const match =
                      row.actual !== null && row.actual === row.expected
                    const mismatch =
                      row.actual !== null && row.actual !== row.expected
                    return (
                      <tr
                        key={idx}
                        className={`border-b border-slate-800/80 transition-colors ${
                          mismatch
                            ? 'bg-rose-950/40'
                            : match
                              ? 'bg-emerald-950/30'
                              : ''
                        }`}
                      >
                        <td className="px-2 py-2">{row.a}</td>
                        {target !== 'NOT' ? (
                          <td className="px-2 py-2">{row.b}</td>
                        ) : null}
                        <td className="px-2 py-2 font-bold text-amber-300">
                          {row.expected}
                        </td>
                        <td className="px-2 py-2 font-bold text-cyan-300">
                          {row.actual === null ? '—' : row.actual}
                        </td>
                        <td className="px-2 py-2">
                          {match ? (
                            <span className="text-emerald-400">✓</span>
                          ) : mismatch ? (
                            <span className="text-rose-400">✗</span>
                          ) : (
                            <span className="text-slate-500">…</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#131C2E] p-4 text-xs">
            <div className="font-bold text-slate-200">
              گیت‌های تأییدشده برای نشان مرحلهٔ ۳:
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center font-mono">
              {(['NOT', 'AND', 'OR'] as const).map((item) => (
                <div
                  key={item}
                  dir="ltr"
                  className={`rounded-lg border px-2 py-2 font-bold ${
                    solvedTargets[item]
                      ? 'animate-value-pop border-emerald-500/60 bg-emerald-950/60 text-emerald-300'
                      : 'border-slate-700 bg-[#0B1220] text-slate-400'
                  }`}
                >
                  {item} {solvedTargets[item] ? '✓' : ''}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
