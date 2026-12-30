/**
 * Pure TypeScript deterministic simulation engine entry point.
 *
 * Architectural rule: modules under `src/engine/` MUST NEVER import React,
 * browser DOM APIs (`window`, `document`), or side-effectful state helpers.
 */

export const ENGINE_CONTRACT_VERSION = '1.0.0' as const

export type Bit = 0 | 1

/**
 * Normalizes any numeric signal into a deterministic binary logic level.
 */
export function clampBit(value: number): Bit {
  return value > 0 ? 1 : 0
}

export * from './circuit.ts'
export * from './transistor.ts'
export * from './gates.ts'
export * from './adder.ts'
export * from './memory.ts'
export * from './alu.ts'
export * from './assembler.ts'
export * from './cpu.ts'
export * from './scoring.ts'
