import { describe, expect, it } from 'vitest'
import { evaluateCircuit } from '../engine/circuit.ts'

describe('Stage 1 — circuit simulation', () => {
  it('returns off with zero current when switch is open', () => {
    const res = evaluateCircuit({
      voltageV: 5,
      resistanceOhm: 220,
      switchClosed: false,
    })

    expect(res.currentA).toBe(0)
    expect(res.currentMa).toBe(0)
    expect(res.resistorPowerMw).toBe(0)
    expect(res.status).toBe('off')
    expect(res.logicLevel).toBe(0)
  })

  it('returns off when supply voltage is at or below LED forward voltage', () => {
    const resAtVf = evaluateCircuit({
      voltageV: 2.0,
      resistanceOhm: 220,
      switchClosed: true,
    })
    const resBelowVf = evaluateCircuit({
      voltageV: 1.5,
      resistanceOhm: 220,
      switchClosed: true,
    })

    expect(resAtVf.currentMa).toBe(0)
    expect(resAtVf.status).toBe('off')
    expect(resBelowVf.currentMa).toBe(0)
    expect(resBelowVf.status).toBe('off')
  })

  it('reports dim when current is positive but below 2 mA', () => {
    const res = evaluateCircuit({
      voltageV: 5,
      resistanceOhm: 3000,
      switchClosed: true,
    })

    expect(res.currentMa).toBeCloseTo(1.0, 4)
    expect(res.status).toBe('dim')
    expect(res.logicLevel).toBe(0)
  })

  it('reports optimal (~13.6 mA) for 5V with 220 Ohm resistor', () => {
    const res = evaluateCircuit({
      voltageV: 5,
      resistanceOhm: 220,
      switchClosed: true,
    })

    expect(res.currentMa).toBeCloseTo(13.636, 2)
    expect(res.resistorPowerMw).toBeCloseTo(40.909, 2)
    expect(res.status).toBe('optimal')
    expect(res.logicLevel).toBe(1)
  })

  it('reports warning between 20 mA and 30 mA', () => {
    const res = evaluateCircuit({
      voltageV: 5,
      resistanceOhm: 120,
      switchClosed: true,
    })

    expect(res.currentMa).toBeCloseTo(25.0, 4)
    expect(res.status).toBe('warning')
    expect(res.logicLevel).toBe(1)
  })

  it('reports burned above 30 mA (5V with 10 Ohm)', () => {
    const res = evaluateCircuit({
      voltageV: 5,
      resistanceOhm: 10,
      switchClosed: true,
    })

    expect(res.currentMa).toBeCloseTo(300.0, 4)
    expect(res.status).toBe('burned')
    expect(res.logicLevel).toBe(1)
  })

  it('validates Stage 1 9V starter burn risk and 10-15 mA precision window', () => {
    const starterBurn = evaluateCircuit({
      voltageV: 9,
      resistanceOhm: 100,
      switchClosed: true,
    })
    expect(starterBurn.status).toBe('burned')
    expect(starterBurn.currentMa).toBeCloseTo(70, 2)

    const precision9v = evaluateCircuit({
      voltageV: 9,
      resistanceOhm: 560,
      switchClosed: true,
    })
    expect(precision9v.status).toBe('optimal')
    expect(precision9v.currentMa).toBeCloseTo(12.5, 2)
    expect(precision9v.currentMa).toBeGreaterThanOrEqual(10)
    expect(precision9v.currentMa).toBeLessThanOrEqual(15)
  })
})
