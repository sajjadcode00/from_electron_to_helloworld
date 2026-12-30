import type { Bit } from './index.ts'

export type GateType = 'NOT' | 'AND' | 'OR' | 'NAND' | 'NOR' | 'XOR' | 'XNOR'

export interface GateNode {
  readonly id: string
  readonly gate: GateType
  readonly inputs: readonly string[]
}

export interface GateCircuitGraph {
  readonly inputs: readonly string[]
  readonly nodes: readonly GateNode[]
  readonly output: string
}

export type GateEvaluationError =
  | 'cycle_detected'
  | 'missing_node'
  | 'invalid_arity'
  | 'disallowed_gate'

export type CircuitEvalResult =
  | {
      readonly ok: true
      readonly values: Readonly<Record<string, Bit>>
      readonly outputValue: Bit
    }
  | {
      readonly ok: false
      readonly error: GateEvaluationError
      readonly message: string
    }

export interface TruthTableRow {
  readonly inputs: Readonly<Record<string, Bit>>
  readonly output: Bit
}

export type TruthTableResult =
  | { readonly ok: true; readonly rows: readonly TruthTableRow[] }
  | {
      readonly ok: false
      readonly error: GateEvaluationError
      readonly message: string
    }

export interface TruthTableMismatch {
  readonly inputs: Readonly<Record<string, Bit>>
  readonly expected: Bit
  readonly actual: Bit
}

export interface CircuitVerificationResult {
  readonly ok: boolean
  readonly passed: boolean
  readonly totalRows: number
  readonly matchedRows: number
  readonly mismatches: readonly TruthTableMismatch[]
  readonly error?: GateEvaluationError
  readonly message?: string
}

export function evalNot(a: Bit): Bit {
  return a === 1 ? 0 : 1
}

export function evalAnd(a: Bit, b: Bit): Bit {
  return a === 1 && b === 1 ? 1 : 0
}

export function evalOr(a: Bit, b: Bit): Bit {
  return a === 1 || b === 1 ? 1 : 0
}

export function evalNand(a: Bit, b: Bit): Bit {
  return evalNot(evalAnd(a, b))
}

export function evalNor(a: Bit, b: Bit): Bit {
  return evalNot(evalOr(a, b))
}

export function evalXor(a: Bit, b: Bit): Bit {
  return a !== b ? 1 : 0
}

export function evalXnor(a: Bit, b: Bit): Bit {
  return evalNot(evalXor(a, b))
}

export function evalGate(gate: GateType, inputs: readonly Bit[]): Bit {
  if (gate === 'NOT') {
    if (inputs.length !== 1) {
      throw new Error(`NOT gate expects 1 input, got ${inputs.length}`)
    }
    return evalNot(inputs[0])
  }

  if (inputs.length !== 2) {
    throw new Error(`${gate} gate expects 2 inputs, got ${inputs.length}`)
  }

  const [a, b] = inputs
  switch (gate) {
    case 'AND':
      return evalAnd(a, b)
    case 'OR':
      return evalOr(a, b)
    case 'NAND':
      return evalNand(a, b)
    case 'NOR':
      return evalNor(a, b)
    case 'XOR':
      return evalXor(a, b)
    case 'XNOR':
      return evalXnor(a, b)
  }
}

export function evaluateGateDag(
  graph: GateCircuitGraph,
  inputValues: Readonly<Record<string, Bit>>,
  options?: { readonly allowedGates?: readonly GateType[] },
): CircuitEvalResult {
  const allowedSet = options?.allowedGates
    ? new Set<GateType>(options.allowedGates)
    : null

  const nodeMap = new Map<string, GateNode>()
  for (const node of graph.nodes) {
    if (allowedSet && !allowedSet.has(node.gate)) {
      return {
        ok: false,
        error: 'disallowed_gate',
        message: `Gate "${node.gate}" on node "${node.id}" is not allowed.`,
      }
    }
    const expectedArity = node.gate === 'NOT' ? 1 : 2
    if (node.inputs.length !== expectedArity) {
      return {
        ok: false,
        error: 'invalid_arity',
        message: `Node "${node.id}" (${node.gate}) requires ${expectedArity} input(s).`,
      }
    }
    nodeMap.set(node.id, node)
  }

  const inputSet = new Set<string>(graph.inputs)
  const resolved: Record<string, Bit> = {}
  for (const inp of graph.inputs) {
    resolved[inp] = inputValues[inp] ?? 0
  }

  const visitState = new Map<string, 'visiting' | 'visited'>()

  function resolveNode(
    id: string,
  ): { ok: true; value: Bit } | { ok: false; error: GateEvaluationError; message: string } {
    if (inputSet.has(id)) {
      return { ok: true, value: resolved[id] }
    }
    const state = visitState.get(id)
    if (state === 'visiting') {
      return {
        ok: false,
        error: 'cycle_detected',
        message: `Combinational feedback loop detected at node "${id}".`,
      }
    }
    if (state === 'visited') {
      return { ok: true, value: resolved[id] }
    }

    const node = nodeMap.get(id)
    if (!node) {
      return {
        ok: false,
        error: 'missing_node',
        message: `Referenced node "${id}" does not exist.`,
      }
    }

    visitState.set(id, 'visiting')
    const argBits: Bit[] = []
    for (const depId of node.inputs) {
      const depRes = resolveNode(depId)
      if (!depRes.ok) {
        return depRes
      }
      argBits.push(depRes.value)
    }

    const val = evalGate(node.gate, argBits)
    resolved[id] = val
    visitState.set(id, 'visited')
    return { ok: true, value: val }
  }

  // Validate all nodes so disconnected cycles are still detected deterministically.
  for (const node of graph.nodes) {
    const res = resolveNode(node.id)
    if (!res.ok) {
      return res
    }
  }

  const outputRes = resolveNode(graph.output)
  if (!outputRes.ok) {
    return outputRes
  }

  return {
    ok: true,
    values: resolved,
    outputValue: outputRes.value,
  }
}

export function generateTruthTable(
  graph: GateCircuitGraph,
  options?: { readonly allowedGates?: readonly GateType[] },
): TruthTableResult {
  const n = graph.inputs.length
  const total = 1 << n
  const rows: TruthTableRow[] = []

  for (let mask = 0; mask < total; mask++) {
    const inputValues: Record<string, Bit> = {}
    for (let idx = 0; idx < n; idx++) {
      const bitPos = n - 1 - idx
      inputValues[graph.inputs[idx]] = ((mask >> bitPos) & 1) === 1 ? 1 : 0
    }
    const evalRes = evaluateGateDag(graph, inputValues, options)
    if (!evalRes.ok) {
      return evalRes
    }
    rows.push({
      inputs: inputValues,
      output: evalRes.outputValue,
    })
  }

  return { ok: true, rows }
}

export function verifyCircuitAgainstTarget(
  graph: GateCircuitGraph,
  target: GateType | ((inputs: Readonly<Record<string, Bit>>) => Bit),
  options?: { readonly allowedGates?: readonly GateType[] },
): CircuitVerificationResult {
  const tableRes = generateTruthTable(graph, options)
  if (!tableRes.ok) {
    return {
      ok: false,
      passed: false,
      totalRows: 0,
      matchedRows: 0,
      mismatches: [],
      error: tableRes.error,
      message: tableRes.message,
    }
  }

  const targetFn =
    typeof target === 'function'
      ? target
      : (inputs: Readonly<Record<string, Bit>>): Bit => {
          const ordered = graph.inputs.map((name) => inputs[name] ?? 0)
          return evalGate(target, ordered)
        }

  const mismatches: TruthTableMismatch[] = []
  for (const row of tableRes.rows) {
    const expected = targetFn(row.inputs)
    if (row.output !== expected) {
      mismatches.push({
        inputs: row.inputs,
        expected,
        actual: row.output,
      })
    }
  }

  const totalRows = tableRes.rows.length
  return {
    ok: true,
    passed: mismatches.length === 0,
    totalRows,
    matchedRows: totalRows - mismatches.length,
    mismatches,
  }
}

export const NAND_MIN_GATE_BUDGETS: Readonly<Record<'NOT' | 'AND' | 'OR', number>> = {
  NOT: 1,
  AND: 2,
  OR: 3,
}

export const NAND_NOT_PRESET: GateCircuitGraph = {
  inputs: ['A'],
  nodes: [{ id: 'out', gate: 'NAND', inputs: ['A', 'A'] }],
  output: 'out',
}

export const NAND_AND_PRESET: GateCircuitGraph = {
  inputs: ['A', 'B'],
  nodes: [
    { id: 'n1', gate: 'NAND', inputs: ['A', 'B'] },
    { id: 'out', gate: 'NAND', inputs: ['n1', 'n1'] },
  ],
  output: 'out',
}

export const NAND_OR_PRESET: GateCircuitGraph = {
  inputs: ['A', 'B'],
  nodes: [
    { id: 'na', gate: 'NAND', inputs: ['A', 'A'] },
    { id: 'nb', gate: 'NAND', inputs: ['B', 'B'] },
    { id: 'out', gate: 'NAND', inputs: ['na', 'nb'] },
  ],
  output: 'out',
}

/**
 * Verifies a user-built circuit for NOT, AND, or OR using strictly NAND gates only.
 */
export function verifyNandOnlySolution(
  targetGate: 'NOT' | 'AND' | 'OR',
  graph: GateCircuitGraph,
): CircuitVerificationResult {
  const expectedInputs = targetGate === 'NOT' ? 1 : 2
  if (graph.inputs.length !== expectedInputs) {
    return {
      ok: false,
      passed: false,
      totalRows: 0,
      matchedRows: 0,
      mismatches: [],
      error: 'invalid_arity',
      message: `${targetGate} requires ${expectedInputs} primary input(s).`,
    }
  }

  return verifyCircuitAgainstTarget(graph, targetGate, {
    allowedGates: ['NAND'],
  })
}
