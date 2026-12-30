import { describe, expect, it } from 'vitest'
import {
  NAND_AND_PRESET,
  NAND_MIN_GATE_BUDGETS,
  NAND_NOT_PRESET,
  NAND_OR_PRESET,
  evalGate,
  evaluateGateDag,
  verifyNandOnlySolution,
  type GateCircuitGraph,
} from '../engine/gates.ts'
import type { Bit } from '../engine/index.ts'

describe('Stage 3 — logic gates, NAND universality & DAG cycle detection', () => {
  it('evaluates all 7 basic gates accurately across truth tables', () => {
    expect(evalGate('NOT', [0])).toBe(1)
    expect(evalGate('NOT', [1])).toBe(0)

    const pairs: readonly [Bit, Bit][] = [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ]
    expect(pairs.map((p) => evalGate('AND', p))).toEqual([0, 0, 0, 1])
    expect(pairs.map((p) => evalGate('OR', p))).toEqual([0, 1, 1, 1])
    expect(pairs.map((p) => evalGate('NAND', p))).toEqual([1, 1, 1, 0])
    expect(pairs.map((p) => evalGate('NOR', p))).toEqual([1, 0, 0, 0])
    expect(pairs.map((p) => evalGate('XOR', p))).toEqual([0, 1, 1, 0])
    expect(pairs.map((p) => evalGate('XNOR', p))).toEqual([1, 0, 0, 1])
  })

  it('verifies NAND-only NOT, AND, and OR solutions exhaustively', () => {
    const notRes = verifyNandOnlySolution('NOT', NAND_NOT_PRESET)
    expect(notRes.ok).toBe(true)
    expect(notRes.passed).toBe(true)
    expect(notRes.totalRows).toBe(2)

    const andRes = verifyNandOnlySolution('AND', NAND_AND_PRESET)
    expect(andRes.ok).toBe(true)
    expect(andRes.passed).toBe(true)
    expect(andRes.totalRows).toBe(4)

    const orRes = verifyNandOnlySolution('OR', NAND_OR_PRESET)
    expect(orRes.ok).toBe(true)
    expect(orRes.passed).toBe(true)
    expect(orRes.totalRows).toBe(4)

    expect(NAND_NOT_PRESET.nodes.length).toBeLessThanOrEqual(
      NAND_MIN_GATE_BUDGETS.NOT,
    )
    expect(NAND_AND_PRESET.nodes.length).toBeLessThanOrEqual(
      NAND_MIN_GATE_BUDGETS.AND,
    )
    expect(NAND_OR_PRESET.nodes.length).toBeLessThanOrEqual(
      NAND_MIN_GATE_BUDGETS.OR,
    )
  })

  it('rejects non-NAND gates in NAND-only verification', () => {
    const cheaterAnd: GateCircuitGraph = {
      inputs: ['A', 'B'],
      nodes: [{ id: 'out', gate: 'AND', inputs: ['A', 'B'] }],
      output: 'out',
    }
    const res = verifyNandOnlySolution('AND', cheaterAnd)
    expect(res.ok).toBe(false)
    expect(res.passed).toBe(false)
    expect(res.error).toBe('disallowed_gate')
  })

  it('detects cycles in combinational gate graphs without stack overflow', () => {
    const cyclicGraph: GateCircuitGraph = {
      inputs: ['A'],
      nodes: [
        { id: 'n1', gate: 'NAND', inputs: ['A', 'n2'] },
        { id: 'n2', gate: 'NAND', inputs: ['n1', 'n1'] },
      ],
      output: 'n2',
    }
    const res = evaluateGateDag(cyclicGraph, { A: 1 })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.error).toBe('cycle_detected')
    }
  })
})
