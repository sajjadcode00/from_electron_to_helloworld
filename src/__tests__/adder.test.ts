import { describe, expect, it } from 'vitest'
import {
  fullAdder,
  halfAdder,
  rippleCarryAdder4Bit,
} from '../engine/adder.ts'
import type { Bit } from '../engine/index.ts'

describe('Stage 4 — binary adders', () => {
  it('exhaustively verifies halfAdder', () => {
    const bits: readonly Bit[] = [0, 1]
    for (const a of bits) {
      for (const b of bits) {
        const res = halfAdder(a, b)
        const total = a + b
        expect(res.sum).toBe(total & 1)
        expect(res.carry).toBe((total >> 1) & 1)
      }
    }
  })

  it('exhaustively verifies fullAdder', () => {
    const bits: readonly Bit[] = [0, 1]
    for (const a of bits) {
      for (const b of bits) {
        for (const cin of bits) {
          const res = fullAdder(a, b, cin)
          const total = a + b + cin
          expect(res.sum).toBe(total & 1)
          expect(res.carry).toBe((total >> 1) & 1)
        }
      }
    }
  })

  it('computes 4-bit addition with intermediate carries and overflow', () => {
    const normal = rippleCarryAdder4Bit(5, 3, 0)
    expect(normal.sum).toBe(8)
    expect(normal.cout).toBe(0)
    expect(normal.total5Bit).toBe(8)
    expect(normal.unsignedOverflow).toBe(false)
    expect(normal.stages.map((s) => s.cout)).toEqual([1, 1, 1, 0])

    const overflow = rippleCarryAdder4Bit(15, 1, 0)
    expect(overflow.sum).toBe(0)
    expect(overflow.cout).toBe(1)
    expect(overflow.total5Bit).toBe(16)
    expect(overflow.unsignedOverflow).toBe(true)
    expect(overflow.sumBits).toEqual([0, 0, 0, 0])
    expect(overflow.stages.map((s) => s.cout)).toEqual([1, 1, 1, 1])

    const maxWithCin = rippleCarryAdder4Bit(15, 15, 1)
    expect(maxWithCin.sum).toBe(15)
    expect(maxWithCin.cout).toBe(1)
    expect(maxWithCin.total5Bit).toBe(31)

    // Stage 4 puzzle: sum=2 (0010), cout=1 (total 18) is solvable via 11 + 7 or 15 + 3
    const puzzle = rippleCarryAdder4Bit(11, 7, 0)
    expect(puzzle.sum).toBe(2)
    expect(puzzle.cout).toBe(1)
    expect(puzzle.total5Bit).toBe(18)
  })
})
