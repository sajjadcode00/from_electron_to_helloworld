import type { Bit } from './index.ts'

export type LedStatus = 'off' | 'dim' | 'optimal' | 'warning' | 'burned'

export interface CircuitInput {
  readonly voltageV: number
  readonly resistanceOhm: number
  readonly switchClosed: boolean
  /** Red LED forward voltage drop (default: 2.0 V). */
  readonly ledVfV?: number
}

export interface CircuitResult {
  readonly voltageV: number
  readonly resistanceOhm: number
  readonly switchClosed: boolean
  readonly ledVfV: number
  readonly currentA: number
  readonly currentMa: number
  readonly resistorPowerMw: number
  readonly status: LedStatus
  /** Digital logic intuition: 1 when active drive current >= 2 mA, else 0. */
  readonly logicLevel: Bit
}

const DEFAULT_LED_VF_V = 2.0

/**
 * Evaluates a simplified linear DC LED + series resistor circuit.
 *
 * Behavioral model note:
 * - Ideal switch (0 Ω closed, ∞ Ω open).
 * - Piecewise-linear LED model: zero current below `ledVfV` (default 2.0 V),
 *   and fixed forward voltage drop `ledVfV` above threshold instead of an
 *   exponential Shockley diode curve or thermal drift.
 */
export function evaluateCircuit(input: CircuitInput): CircuitResult {
  const ledVfV = input.ledVfV ?? DEFAULT_LED_VF_V
  const voltageV = Math.max(0, input.voltageV)
  const resistanceOhm = Math.max(0.1, input.resistanceOhm)

  let currentA = 0
  if (input.switchClosed && voltageV > ledVfV) {
    currentA = (voltageV - ledVfV) / resistanceOhm
  }

  const currentMa = currentA * 1000
  const resistorPowerMw = currentA * currentA * resistanceOhm * 1000

  let status: LedStatus
  if (currentA === 0) {
    status = 'off'
  } else if (currentMa < 2) {
    status = 'dim'
  } else if (currentMa <= 20) {
    status = 'optimal'
  } else if (currentMa <= 30) {
    status = 'warning'
  } else {
    status = 'burned'
  }

  const logicLevel: Bit = currentMa >= 2 ? 1 : 0

  return {
    voltageV,
    resistanceOhm,
    switchClosed: input.switchClosed,
    ledVfV,
    currentA,
    currentMa,
    resistorPowerMw,
    status,
    logicLevel,
  }
}
