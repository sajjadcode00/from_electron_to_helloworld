import { describe, expect, it } from 'vitest'
import {
  stepDFlipFlop,
  stepRegister8Bit,
  stepSRLatch,
  type DFlipFlopState,
  type Register8BitState,
} from '../engine/memory.ts'

describe('Stage 5 — SR Latch, D Flip-Flop & 8-Bit Register', () => {
  it('handles SR latch set, hold, reset, and invalid_forbidden', () => {
    const setRes = stepSRLatch(0, 1, 0)
    expect(setRes).toEqual({ q: 1, qBar: 0, status: 'set' })

    const holdHigh = stepSRLatch(setRes.q, 0, 0)
    expect(holdHigh).toEqual({ q: 1, qBar: 0, status: 'hold' })

    const resetRes = stepSRLatch(holdHigh.q, 0, 1)
    expect(resetRes).toEqual({ q: 0, qBar: 1, status: 'reset' })

    const holdLow = stepSRLatch(resetRes.q, 0, 0)
    expect(holdLow).toEqual({ q: 0, qBar: 1, status: 'hold' })

    const forbidden = stepSRLatch(1, 1, 1)
    expect(forbidden.status).toBe('invalid_forbidden')
    expect(forbidden.q).toBe(0)
    expect(forbidden.qBar).toBe(0)
  })

  it('triggers D Flip-Flop only on rising clock edge and honors async/sync reset', () => {
    let state: DFlipFlopState = { q: 0, prevClk: 0 }

    // Steady low clock: changing D must not latch
    const steadyLow = stepDFlipFlop(state, 1, 0, 0)
    expect(steadyLow.risingEdge).toBe(false)
    expect(steadyLow.nextState.q).toBe(0)

    // Rising edge 0 -> 1 latches D=1
    const rising = stepDFlipFlop(steadyLow.nextState, 1, 1, 0)
    expect(rising.risingEdge).toBe(true)
    expect(rising.event).toBe('latched')
    expect(rising.nextState.q).toBe(1)

    // Steady high clock: D=0 must not latch
    const steadyHigh = stepDFlipFlop(rising.nextState, 0, 1, 0)
    expect(steadyHigh.risingEdge).toBe(false)
    expect(steadyHigh.nextState.q).toBe(1)

    // Async reset clears immediately even without rising edge
    const asyncReset = stepDFlipFlop(steadyHigh.nextState, 1, 1, 1, 'async')
    expect(asyncReset.event).toBe('reset')
    expect(asyncReset.nextState.q).toBe(0)

    // Sync reset waits for rising edge
    state = { q: 1, prevClk: 1 }
    const syncNoEdge = stepDFlipFlop(state, 1, 0, 1, 'sync')
    expect(syncNoEdge.event).toBe('hold')
    expect(syncNoEdge.nextState.q).toBe(1)

    const syncOnEdge = stepDFlipFlop(syncNoEdge.nextState, 1, 1, 1, 'sync')
    expect(syncOnEdge.event).toBe('reset')
    expect(syncOnEdge.nextState.q).toBe(0)
  })

  it('respects writeEnable and rising edge on 8-bit register', () => {
    const initial: Register8BitState = { value: 0, prevClk: 0 }

    // Rising edge with writeEnable=0 holds previous value
    const disabled = stepRegister8Bit(initial, 72, 0, 1, 0)
    expect(disabled.event).toBe('hold')
    expect(disabled.nextState.value).toBe(0)

    // Drop clock back to 0, then rising edge with writeEnable=1 loads 72
    const clkLow = stepRegister8Bit(disabled.nextState, 72, 1, 0, 0)
    const loaded = stepRegister8Bit(clkLow.nextState, 72, 1, 1, 0)
    expect(loaded.event).toBe('loaded')
    expect(loaded.nextState.value).toBe(72)

    // Reset clears to 0
    const cleared = stepRegister8Bit(loaded.nextState, 72, 1, 1, 1)
    expect(cleared.event).toBe('reset')
    expect(cleared.nextState.value).toBe(0)

    // Stage 5 state-retention proof: load 0x48 (72), change input to 0xFF with WE=0, pulse CLK
    const r0 = stepRegister8Bit({ value: 0, prevClk: 0 }, 0x48, 1, 1, 0)
    expect(r0.nextState.value).toBe(0x48)
    const r1 = stepRegister8Bit(r0.nextState, 0xff, 0, 0, 0)
    const r2 = stepRegister8Bit(r1.nextState, 0xff, 0, 1, 0)
    expect(r2.event).toBe('hold')
    expect(r2.nextState.value).toBe(0x48)
  })
})
