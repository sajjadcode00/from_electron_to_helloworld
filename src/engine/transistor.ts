import type { Bit } from './index.ts'

export type TransistorMode = 'switch' | 'inverter'

export interface TransistorInput {
  readonly mode: TransistorMode
  readonly vGateV: number
  /** Gate threshold voltage (default: 2.0 V). */
  readonly vThresholdV?: number
  /** Supply rail voltage (default: 5.0 V). */
  readonly vSupplyV?: number
  /** Pull-up resistor used in inverter mode (default: 1000 Ω). */
  readonly pullUpOhm?: number
  /** Optional series resistor for LED load in switch mode (default: 220 Ω). */
  readonly ledLoadOhm?: number
  /** Optional LED forward voltage in switch mode (default: 2.0 V). */
  readonly ledVfV?: number
}

export interface TransistorResult {
  readonly mode: TransistorMode
  readonly vGateV: number
  readonly vThresholdV: number
  readonly vSupplyV: number
  readonly conducting: boolean
  readonly inputLogic: Bit
  readonly outputLogic: Bit
  readonly outputVoltageV: number
  readonly loadCurrentMa: number
  readonly ledLit: boolean
}

const DEFAULT_VTH_V = 2.0
const DEFAULT_SUPPLY_V = 5.0
const DEFAULT_PULL_UP_OHM = 1000
const DEFAULT_LED_LOAD_OHM = 220
const DEFAULT_LED_VF_V = 2.0

/**
 * Evaluates a behavioral N-channel MOSFET low-side switch or NMOS inverter.
 *
 * Digital switching abstraction note:
 * - Treats the MOSFET as an ideal voltage-controlled switch: OFF below `vThresholdV`
 *   and zero on-resistance (`Rds(on) = 0 Ω`) at or above `vThresholdV`.
 * - Omits analog triode/saturation curves, subthreshold conduction, Miller
 *   capacitance, and channel-length modulation.
 */
export function evaluateTransistor(input: TransistorInput): TransistorResult {
  const vThresholdV = input.vThresholdV ?? DEFAULT_VTH_V
  const vSupplyV = Math.max(0, input.vSupplyV ?? DEFAULT_SUPPLY_V)
  const pullUpOhm = Math.max(1, input.pullUpOhm ?? DEFAULT_PULL_UP_OHM)
  const ledLoadOhm = Math.max(1, input.ledLoadOhm ?? DEFAULT_LED_LOAD_OHM)
  const ledVfV = input.ledVfV ?? DEFAULT_LED_VF_V

  const conducting = input.vGateV >= vThresholdV
  const inputLogic: Bit = conducting ? 1 : 0

  if (input.mode === 'switch') {
    const canDriveLed = conducting && vSupplyV > ledVfV
    const loadCurrentMa = canDriveLed
      ? ((vSupplyV - ledVfV) / ledLoadOhm) * 1000
      : 0
    const ledLit = loadCurrentMa >= 2

    return {
      mode: 'switch',
      vGateV: input.vGateV,
      vThresholdV,
      vSupplyV,
      conducting,
      inputLogic,
      outputLogic: canDriveLed ? 1 : 0,
      outputVoltageV: conducting ? 0 : vSupplyV,
      loadCurrentMa,
      ledLit,
    }
  }

  // Inverter mode: low-side NMOS + pull-up resistor forms a hardware NOT gate.
  const outputLogic: Bit = conducting ? 0 : 1
  const outputVoltageV = conducting ? 0 : vSupplyV
  const loadCurrentMa = conducting ? (vSupplyV / pullUpOhm) * 1000 : 0

  return {
    mode: 'inverter',
    vGateV: input.vGateV,
    vThresholdV,
    vSupplyV,
    conducting,
    inputLogic,
    outputLogic,
    outputVoltageV,
    loadCurrentMa,
    ledLit: outputLogic === 1 && vSupplyV >= ledVfV,
  }
}
