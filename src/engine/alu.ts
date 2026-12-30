export type AluOp =
  | 'PASS_B'
  | 'ADD'
  | 'SUB'
  | 'AND'
  | 'OR'
  | 'XOR'
  | 'NOT'
  | 'SHL'

export interface AluResult {
  readonly op: AluOp
  readonly a: number
  readonly b: number
  readonly result: number
  /**
   * Carry / Borrow / Shift-out bit:
   * - ADD: 1 when unsigned (a + b) > 255
   * - SUB: 1 when unsigned borrow occurs (a < b), matching the x86 SUB borrow convention
   *   (whereas 6502/ARM use inverted borrow ~borrow, and MIPS has no carry flag)
   * - SHL: MSB shifted out of bit 7 before masking
   * - PASS_B, AND, OR, XOR, NOT: 0
   */
  readonly carry: 0 | 1
  readonly zero: boolean
  readonly negative: boolean
  /** Two's complement signed overflow (computed for ADD and SUB). */
  readonly signedOverflow: boolean
}

/**
 * Evaluates an unsigned 8-bit ALU (0..255, modulo 256).
 * Conceptually chains two 4-bit adders for 8-bit arithmetic.
 */
export function evaluateAlu(op: AluOp, a: number, b: number): AluResult {
  const a8 = a & 0xff
  const b8 = b & 0xff

  let result = 0
  let carry: 0 | 1 = 0
  let signedOverflow = false

  switch (op) {
    case 'PASS_B':
      result = b8
      break
    case 'ADD': {
      const raw = a8 + b8
      result = raw & 0xff
      carry = raw > 0xff ? 1 : 0
      signedOverflow = (((a8 ^ result) & (b8 ^ result)) & 0x80) !== 0
      break
    }
    case 'SUB': {
      const raw = a8 - b8
      result = raw & 0xff
      carry = a8 < b8 ? 1 : 0
      signedOverflow = (((a8 ^ b8) & (a8 ^ result)) & 0x80) !== 0
      break
    }
    case 'AND':
      result = a8 & b8
      break
    case 'OR':
      result = a8 | b8
      break
    case 'XOR':
      result = a8 ^ b8
      break
    case 'NOT':
      result = (~a8) & 0xff
      break
    case 'SHL':
      carry = (a8 & 0x80) !== 0 ? 1 : 0
      result = (a8 << 1) & 0xff
      break
  }

  return {
    op,
    a: a8,
    b: b8,
    result,
    carry,
    zero: result === 0,
    negative: (result & 0x80) !== 0,
    signedOverflow,
  }
}
