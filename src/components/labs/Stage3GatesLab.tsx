import { useEffect, useState } from 'react'
import {
  NAND_AND_PRESET,
  NAND_MIN_GATE_BUDGETS,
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
  readonly onMistake: () => void
  readonly onComplete: (options?: {
    readonly precisionAchieved?: boolean
    readonly payload?: unknown
  }) => void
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
  onMistake,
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
    Readonly<Record<ChallengeTarget, { readonly solved: boolean; readonly optimal: boolean }>>
  >({
    NOT: { solved: false, optimal: false },
    AND: { solved: false, optimal: false },
    OR: { solved: false, optimal: false },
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

  const allSolved =
    solvedTargets.NOT.solved &&
    solvedTargets.AND.solved &&
    solvedTargets.OR.solved
  const allOptimal =
    solvedTargets.NOT.optimal &&
    solvedTargets.AND.optimal &&
    solvedTargets.OR.optimal

  useEffect(() => {
    if (solvedTargets.NOT.solved) onMission('nand-not')
    if (solvedTargets.AND.solved) onMission('nand-and')
    if (solvedTargets.OR.solved) onMission('nand-or')
    if (allSolved && !isCompleted) {
      const notCircuit = buildGraph('NOT', builders.NOT).graph
      const andCircuit = buildGraph('AND', builders.AND).graph
      const orCircuit = buildGraph('OR', builders.OR).graph
      onComplete({
        precisionAchieved: allOptimal,
        payload:
          notCircuit && andCircuit && orCircuit
            ? { notCircuit, andCircuit, orCircuit }
            : undefined,
      })
    }
  }, [
    solvedTargets,
    allSolved,
    allOptimal,
    builders,
    isCompleted,
    onMission,
    onComplete,
  ])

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
      onMistake()
      setVerifyFeedback(
        verification.error === 'cycle_detected'
          ? 'حلقهٔ بازخورد (Cycle) در مدار وجود دارد! روی سیم قرمز کلیک کنید تا قطع شود.'
          : (verification.message ?? 'خطا در بررسی مدار.'),
      )
      return
    }
    if (verification.passed) {
      const budget = NAND_MIN_GATE_BUDGETS[target]
      const withinBudget = currentBuilder.gates.length <= budget
      setSolvedTargets((prev) => ({
        ...prev,
        [target]: { solved: true, optimal: withinBudget },
      }))
      setVerifyFeedback(
        withinBudget
          ? `عالی! مدار ${target} با بودجهٔ بهینه (${currentBuilder.gates.length}/${budget} گیت NAND) تمام ${verification.totalRows} سطر را پاس کرد.`
          : `مدار ${target} درست کار می‌کند! برای امتیاز دقت بیشتر می‌توانید با ${budget} گیت NAND هم بسازیدش (الان ${currentBuilder.gates.length} گیت است).`,
      )
    } else {
      onMistake()
      setVerifyFeedback(
        `${verification.matchedRows} از ${verification.totalRows} سطر درست بود. سطرهای قرمز جدول را بررسی کنید.`,
      )
    }
  }

  const challengeTabs: readonly SegmentedTabItem<ChallengeTarget>[] = [
    { id: 'NOT', label: `ساخت NOT ${solvedTargets.NOT.solved ? '✓' : ''}` },
    { id: 'AND', label: `ساخت AND ${solvedTargets.AND.solved ? '✓' : ''}` },
    { id: 'OR', label: `ساخت OR ${solvedTargets.OR.solved ? '✓' : ''}` },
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
      className="overflow-hidden rounded-2xl border border-[#1E293B] bg-[#0B1220] text-slate-100 shadow-sm"
    >
      {/* Top Sub-Challenge Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] bg-[#0F172A] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-emerald-400"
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
            pillClassName="bg-[#00629B]"
          />
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] bg-[#0B1220] px-5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <TactileButton
            disabled={currentBuilder.gates.length >= MAX_GATES}
            onClick={handleAddGate}
            className="min-h-11 rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 font-semibold text-slate-100 hover:border-[#38BDF8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] disabled:opacity-40"
          >
            + افزودن گیت NAND ({currentBuilder.gates.length}/{MAX_GATES})
          </TactileButton>
          <TactileButton
            disabled={currentBuilder.gates.length <= 1}
            onClick={handleRemoveLastGate}
            className="min-h-11 rounded-lg border border-[#1E293B] bg-[#0F172A] px-3 py-2 text-slate-300 hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] disabled:opacity-40"
          >
            حذف آخرین گیت
          </TactileButton>
          <TactileButton
            onClick={() => {
              playWireSnap()
              updateCurrentBuilder(() => presetToBuilder(target))
            }}
            className="min-h-11 rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 font-semibold text-amber-200 hover:bg-amber-950/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            بارگذاری راهنمای گام
          </TactileButton>
          <TactileButton
            onClick={() => {
              updateCurrentBuilder(() => createEmptyBuilder(target))
              setSelectedPin(null)
            }}
            className="min-h-11 rounded-lg border border-[#1E293B] px-3 py-2 text-slate-400 hover:border-slate-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            پاک کردن سیم‌ها
          </TactileButton>
        </div>

        <TactileButton
          onClick={handleVerifyTruthTable}
          className="min-h-11 rounded-lg bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
        >
          بررسی جدول درستی
        </TactileButton>
      </div>

      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[1.45fr_1fr] lg:p-6">
        {/* SVG Touch-Friendly DAG Wire Builder */}
        <div className="space-y-3">
          <div className="text-xs text-slate-300">
            {selectedPin
              ? selectedPin.kind === 'source'
                ? `خروجی ${selectedPin.id} انتخاب شد — حالا روی یک پایهٔ ورودی یا OUT بزنید.`
                : 'پایهٔ ورودی انتخاب شد — حالا روی یک خروجی (A، B یا گیت) بزنید.'
              : 'روی یک خروجی کلیک کنید و سپس روی ورودی مقصد کلیک کنید (برای قطع سیم، روی خود سیم بزنید).'}
          </div>

          <div className="bench-grid rounded-xl border border-[#1E293B] bg-[#0F172A] p-3">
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
                      : '#38BDF8'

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
                      strokeWidth="2.25"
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
                      rx="10"
                      fill="#0B1220"
                      stroke={isCycleError ? '#EF4444' : '#38BDF8'}
                      strokeWidth="1.75"
                    />
                    <circle
                      cx="40"
                      cy="0"
                      r="5"
                      fill="#0B1220"
                      stroke="#38BDF8"
                      strokeWidth="1.75"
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
                            ? '#38BDF8'
                            : '#1E293B'
                      }
                      stroke="#F8FAFC"
                      strokeWidth="1.75"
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
                            ? '#38BDF8'
                            : '#1E293B'
                      }
                      stroke="#F8FAFC"
                      strokeWidth="1.75"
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
                      strokeWidth="1.75"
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
                        ? '#38BDF8'
                        : '#1E293B'
                  }
                  stroke="#F8FAFC"
                  strokeWidth="1.75"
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
                      : '#0B1220'
                  }
                  stroke={
                    liveEval?.ok && liveEval.outputValue === 1
                      ? '#10B981'
                      : '#64748B'
                  }
                  strokeWidth="1.75"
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
                  stroke="#38BDF8"
                  strokeWidth="2"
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
                  ? 'border-red-500/40 bg-red-950/40 text-red-200'
                  : verification?.passed
                    ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
                    : 'border-amber-500/40 bg-amber-950/40 text-amber-200'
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
          <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-4">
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
                  <tr className="border-b border-[#1E293B] text-slate-400">
                    <th className="px-2 py-2">A</th>
                    {target !== 'NOT' ? <th className="px-2 py-2">B</th> : null}
                    <th className="px-2 py-2 text-amber-300">Expected</th>
                    <th className="px-2 py-2 text-sky-300">Circuit</th>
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
                        className={`border-b border-[#1E293B]/80 transition-colors ${
                          mismatch
                            ? 'bg-red-950/35'
                            : match
                              ? 'bg-emerald-950/25'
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
                        <td className="px-2 py-2 font-bold text-sky-300">
                          {row.actual === null ? '—' : row.actual}
                        </td>
                        <td className="px-2 py-2">
                          {match ? (
                            <span className="text-emerald-400">✓</span>
                          ) : mismatch ? (
                            <span className="text-red-400">✗</span>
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

          <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-4 text-xs">
            <div className="flex items-center justify-between font-bold text-slate-200">
              <span>گیت‌های تأییدشده:</span>
              <span dir="ltr" className="font-mono text-amber-300">
                Budget {target}: {currentBuilder.gates.length}/
                {NAND_MIN_GATE_BUDGETS[target]}
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center font-mono">
              {(['NOT', 'AND', 'OR'] as const).map((item) => (
                <div
                  key={item}
                  dir="ltr"
                  className={`rounded-lg border px-2 py-2 font-bold ${
                    solvedTargets[item].solved
                      ? 'animate-value-pop border-emerald-500/50 bg-emerald-950/50 text-emerald-300'
                      : 'border-[#1E293B] bg-[#0B1220] text-slate-400'
                  }`}
                >
                  {item} {solvedTargets[item].solved ? '✓' : ''}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
