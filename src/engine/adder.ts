import type { Bit } from './index.ts'
import { evalAnd, evalOr, evalXor } from './gates.ts'

export interface HalfAdderResult {
  readonly sum: Bit
  readonly carry: Bit
}

export interface FullAdderResult {
  readonly sum: Bit
  readonly carry: Bit
}

export interface AdderStageTrace {
  readonly bitIndex: 0 | 1 | 2 | 3
  readonly a: Bit
  readonly b: Bit
  readonly cin: Bit
  readonly sum: Bit
  readonly cout: Bit
}

export interface RippleCarryAdder4BitResult {
  readonly aValue: number
  readonly bValue: number
  readonly cin: Bit
  readonly aBits: readonly [Bit, Bit, Bit, Bit]
  readonly bBits: readonly [Bit, Bit, Bit, Bit]
  readonly sumBits: readonly [Bit, Bit, Bit, Bit]
  readonly stages: readonly [
    AdderStageTrace,
    AdderStageTrace,
    AdderStageTrace,
    AdderStageTrace,
  ]
  readonly sum: number
  readonly cout: Bit
  readonly total5Bit: number
  readonly unsignedOverflow: boolean
  readonly signedOverflow: boolean
}

export function halfAdder(a: Bit, b: Bit): HalfAdderResult {
  return {
    sum: evalXor(a, b),
    carry: evalAnd(a, b),
  }
}

export function fullAdder(a: Bit, b: Bit, cin: Bit): FullAdderResult {
  const first = halfAdder(a, b)
  const second = halfAdder(first.sum, cin)
  return {
    sum: second.sum,
    carry: evalOr(first.carry, second.carry),
  }
}

function to4BitTuple(value: number): readonly [Bit, Bit, Bit, Bit] {
  const masked = value & 0x0f
  return [
    (masked & 0b0001) !== 0 ? 1 : 0,
    (masked & 0b0010) !== 0 ? 1 : 0,
    (masked & 0b0100) !== 0 ? 1 : 0,
    (masked & 0b1000) !== 0 ? 1 : 0,
  ]
}

/**
 * 4-bit ripple-carry adder built by chaining 4 full adders from LSB (bit 0) to MSB (bit 3).
 */
export function rippleCarryAdder4Bit(
  a: number,
  b: number,
  cin: Bit = 0,
): RippleCarryAdder4BitResult {
  const aValue = a & 0x0f
  const bValue = b & 0x0f
  const aBits = to4BitTuple(aValue)
  const bBits = to4BitTuple(bValue)

  const s0 = fullAdder(aBits[0], bBits[0], cin)
  const s1 = fullAdder(aBits[1], bBits[1], s0.carry)
  const s2 = fullAdder(aBits[2], bBits[2], s1.carry)
  const s3 = fullAdder(aBits[3], bBits[3], s2.carry)

  const stages: readonly [
    AdderStageTrace,
    AdderStageTrace,
    AdderStageTrace,
    AdderStageTrace,
  ] = [
    { bitIndex: 0, a: aBits[0], b: bBits[0], cin, sum: s0.sum, cout: s0.carry },
    { bitIndex: 1, a: aBits[1], b: bBits[1], cin: s0.carry, sum: s1.sum, cout: s1.carry },
    { bitIndex: 2, a: aBits[2], b: bBits[2], cin: s1.carry, sum: s2.sum, cout: s2.carry },
    { bitIndex: 3, a: aBits[3], b: bBits[3], cin: s2.carry, sum: s3.sum, cout: s3.carry },
  ]

  const sumBits: readonly [Bit, Bit, Bit, Bit] = [s0.sum, s1.sum, s2.sum, s3.sum]
  const sum = s0.sum | (s1.sum << 1) | (s2.sum << 2) | (s3.sum << 3)
  const cout = s3.carry
  const total5Bit = sum | (cout << 4)

  return {
    aValue,
    bValue,
    cin,
    aBits,
    bBits,
    sumBits,
    stages,
    sum,
    cout,
    total5Bit,
    unsignedOverflow: cout === 1,
    signedOverflow: s2.carry !== cout,
  }
}
