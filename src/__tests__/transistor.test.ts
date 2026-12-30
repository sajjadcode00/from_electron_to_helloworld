import { describe, expect, it } from 'vitest'
import { evaluateTransistor } from '../engine/transistor.ts'

describe('Stage 2 — transistor MOSFET switching', () => {
  it('stays OFF below threshold voltage in switch mode', () => {
    const res = evaluateTransistor({
      mode: 'switch',
      vGateV: 1.5,
    })

    expect(res.conducting).toBe(false)
    expect(res.inputLogic).toBe(0)
    expect(res.outputLogic).toBe(0)
    expect(res.loadCurrentMa).toBe(0)
    expect(res.ledLit).toBe(false)
  })

  it('turns load ON at or above threshold voltage in switch mode', () => {
    const res = evaluateTransistor({
      mode: 'switch',
      vGateV: 2.0,
      vSupplyV: 5.0,
      ledLoadOhm: 220,
    })

    expect(res.conducting).toBe(true)
    expect(res.inputLogic).toBe(1)
    expect(res.outputLogic).toBe(1)
    expect(res.loadCurrentMa).toBeCloseTo(13.636, 2)
    expect(res.ledLit).toBe(true)
  })

  it('implements a hardware NOT gate truth table in inverter mode', () => {
    const lowIn = evaluateTransistor({
      mode: 'inverter',
      vGateV: 0,
      vSupplyV: 5.0,
      pullUpOhm: 1000,
    })
    expect(lowIn.inputLogic).toBe(0)
    expect(lowIn.outputLogic).toBe(1)
    expect(lowIn.outputVoltageV).toBe(5.0)

    const highIn = evaluateTransistor({
      mode: 'inverter',
      vGateV: 5.0,
      vSupplyV: 5.0,
      pullUpOhm: 1000,
    })
    expect(highIn.inputLogic).toBe(1)
    expect(highIn.outputLogic).toBe(0)
    expect(highIn.outputVoltageV).toBe(0)
    expect(highIn.loadCurrentMa).toBeCloseTo(5.0, 4)
  })
})
