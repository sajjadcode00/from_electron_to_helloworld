import type { Bit } from './index.ts'

export type SRLatchStatus = 'hold' | 'set' | 'reset' | 'invalid_forbidden'

export interface SRLatchResult {
  readonly q: Bit
  readonly qBar: Bit
  readonly status: SRLatchStatus
}

export interface DFlipFlopState {
  readonly q: Bit
  readonly prevClk: Bit
}

export type ResetMode = 'async' | 'sync'

export interface DFlipFlopStepResult {
  readonly nextState: DFlipFlopState
  readonly risingEdge: boolean
  readonly event: 'reset' | 'latched' | 'hold'
}

export interface Register8BitState {
  readonly value: number
  readonly prevClk: Bit
}

export interface Register8BitStepResult {
  readonly nextState: Register8BitState
  readonly risingEdge: boolean
  readonly event: 'reset' | 'loaded' | 'hold'
}

/**
 * Evaluates an active-high NOR-style SR Latch.
 *
 * - `S=0, R=0` -> holds `prevQ`.
 * - `S=1, R=0` -> sets `Q=1, Qbar=0`.
 * - `S=0, R=1` -> resets `Q=0, Qbar=1`.
 * - `S=1, R=1` -> explicitly flagged `'invalid_forbidden'` (both outputs forced low
 *   in a physical NOR latch, creating a race condition if released simultaneously).
 */
export function stepSRLatch(prevQ: Bit, s: Bit, r: Bit): SRLatchResult {
  if (s === 1 && r === 1) {
    return {
      q: 0,
      qBar: 0,
      status: 'invalid_forbidden',
    }
  }
  if (s === 1) {
    return {
      q: 1,
      qBar: 0,
      status: 'set',
    }
  }
  if (r === 1) {
    return {
      q: 0,
      qBar: 1,
      status: 'reset',
    }
  }
  return {
    q: prevQ,
    qBar: prevQ === 1 ? 0 : 1,
    status: 'hold',
  }
}

/**
 * Evaluates a rising-edge-triggered D Flip-Flop.
 *
 * Reset documentation:
 * - `'async'` (default): active-high `reset=1` clears `Q=0` immediately regardless of `clk`.
 * - `'sync'`: active-high `reset=1` clears `Q=0` only on a rising clock edge (`prevClk=0 && clk=1`).
 */
export function stepDFlipFlop(
  state: DFlipFlopState,
  d: Bit,
  clk: Bit,
  reset: Bit = 0,
  resetMode: ResetMode = 'async',
): DFlipFlopStepResult {
  const risingEdge = state.prevClk === 0 && clk === 1

  if (reset === 1 && (resetMode === 'async' || risingEdge)) {
    return {
      nextState: { q: 0, prevClk: clk },
      risingEdge,
      event: 'reset',
    }
  }

  if (risingEdge) {
    return {
      nextState: { q: d, prevClk: clk },
      risingEdge: true,
      event: 'latched',
    }
  }

  return {
    nextState: { q: state.q, prevClk: clk },
    risingEdge: false,
    event: 'hold',
  }
}

/**
 * Evaluates an 8-bit rising-edge-triggered register with active-high `writeEnable`
 * and asynchronous active-high `reset` (or optional synchronous reset).
 */
export function stepRegister8Bit(
  state: Register8BitState,
  value: number,
  writeEnable: Bit | boolean,
  clk: Bit,
  reset: Bit = 0,
  resetMode: ResetMode = 'async',
): Register8BitStepResult {
  const risingEdge = state.prevClk === 0 && clk === 1
  const currentVal = state.value & 0xff
  const enabled = writeEnable === 1 || writeEnable === true

  if (reset === 1 && (resetMode === 'async' || risingEdge)) {
    return {
      nextState: { value: 0, prevClk: clk },
      risingEdge,
      event: 'reset',
    }
  }

  if (risingEdge && enabled) {
    return {
      nextState: { value: value & 0xff, prevClk: clk },
      risingEdge: true,
      event: 'loaded',
    }
  }

  return {
    nextState: { value: currentVal, prevClk: clk },
    risingEdge,
    event: 'hold',
  }
}
