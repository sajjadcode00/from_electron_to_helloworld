import { describe, expect, it } from 'vitest'
import { evaluateAlu } from '../engine/alu.ts'

describe('Stage 6 — 8-bit ALU', () => {
  it('supports all 8 ALU operations deterministically', () => {
    expect(evaluateAlu('PASS_B', 10, 42).result).toBe(42)
    expect(evaluateAlu('ADD', 12, 30).result).toBe(42)
    expect(evaluateAlu('SUB', 50, 8).result).toBe(42)
    expect(evaluateAlu('AND', 0b11001010, 0b10101100).result).toBe(0b10001000)
    expect(evaluateAlu('OR', 0b11000000, 0b00001010).result).toBe(0b11001010)
    expect(evaluateAlu('XOR', 0b11110000, 0b10101010).result).toBe(0b01011010)
    expect(evaluateAlu('NOT', 0b00001111, 0).result).toBe(0b11110000)

    const shl = evaluateAlu('SHL', 0b10000001, 0)
    expect(shl.result).toBe(0b00000010)
    expect(shl.carry).toBe(1)
  })

  it('handles 255 + 1 = 0 wrap-around with carry and zero flags', () => {
    const res = evaluateAlu('ADD', 255, 1)
    expect(res.result).toBe(0)
    expect(res.carry).toBe(1)
    expect(res.zero).toBe(true)
    expect(res.negative).toBe(false)
    expect(res.signedOverflow).toBe(false)
  })

  it('sets borrow carry=1 when SUB underflows (a < b) and tracks signedOverflow', () => {
    const subUnderflow = evaluateAlu('SUB', 3, 5)
    expect(subUnderflow.result).toBe(254)
    expect(subUnderflow.carry).toBe(1)
    expect(subUnderflow.zero).toBe(false)
    expect(subUnderflow.negative).toBe(true)

    const signedPosOverflow = evaluateAlu('ADD', 127, 1)
    expect(signedPosOverflow.result).toBe(128)
    expect(signedPosOverflow.carry).toBe(0)
    expect(signedPosOverflow.signedOverflow).toBe(true)

    // Stage 6 bitwise ASCII case conversion ('A' 65 -> 'a' 97 via OR/XOR 32)
    expect(evaluateAlu('OR', 65, 32).result).toBe(97)
    expect(evaluateAlu('XOR', 65, 32).result).toBe(97)
  })
})
