import { describe, expect, it } from 'vitest'
import { assemble } from '../engine/assembler.ts'
import {
  STAGE7_ADD_RAM_SOURCE,
  STAGE8_BUGGY_STARTER_SOURCE,
  STAGE8_CODE_GOLF_CHALLENGE,
  STAGE8_HELLO_WORLD_SOURCE,
  createCpuState,
  runAssemblySource,
  runCpu,
  stepCpu,
} from '../engine/cpu.ts'

describe('Stages 7 & 8 — Assembler & 8-bit CPU', () => {
  it('assembles labels, comments, hex literals, and .data bytes with encodings', () => {
    const res = assemble(`
      ; Load 'H' (0x48) and output it
      START:
        LDI R0, 0x48 ; ASCII H
        OUT R0
        HLT
    `)

    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.labels.START).toBe(0)
      expect(res.instructions).toHaveLength(3)
      expect(res.instructions[0].imm).toBe(0x48)
      expect(res.instructions[0].hex).toMatch(/^0x[0-9A-F]{4}$/)
      expect(res.instructions[0].binary).toMatch(/^[01]{5}_[01]{2}_0_[01]{8}$/)
    }
  })

  it('reports line-numbered assembler errors for invalid syntax or labels', () => {
    const res = assemble(`
      LDI R9, 10
      JMP MISSING_LABEL
      BADOP R0
    `)

    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.errors.length).toBeGreaterThanOrEqual(3)
      expect(res.errors[0].line).toBe(2)
      expect(res.errors[1].line).toBe(3)
      expect(res.errors[2].line).toBe(4)
    }
  })

  it('runs Stage 7 RAM addition demo and populates bus trace metadata', () => {
    const res = runAssemblySource(STAGE7_ADD_RAM_SOURCE)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.run.status).toBe('halted')
      expect(res.run.finalState.registers[0]).toBe(12)
      expect(res.run.finalState.ram[2]).toBe(12)
      expect(res.run.finalState.outputBytes).toEqual([12])

      const addTrace = res.run.traces[2]
      expect(addTrace.phases).toEqual(['FETCH', 'DECODE', 'EXECUTE', 'WRITEBACK'])
      expect(addTrace.activeUnits).toContain('alu')
      expect(addTrace.activeBuses).toContain('alu_bus')
    }
  })

  it('runs Stage 8 loop program to genuinely output "HELLO WORLD"', () => {
    const res = runAssemblySource(STAGE8_HELLO_WORLD_SOURCE, 200)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.run.status).toBe('halted')
      expect(res.run.finalState.outputText).toBe('HELLO WORLD')
      expect(res.run.finalState.outputBytes).toEqual(
        Array.from('HELLO WORLD').map((ch) => ch.charCodeAt(0)),
      )
      expect(res.run.cyclesExecuted).toBeLessThan(100)
    }
  })

  it('verifies Stage 8 Code Golf target for "IEEE"', () => {
    const assembled = assemble(STAGE8_CODE_GOLF_CHALLENGE.optimalSource)
    expect(assembled.ok).toBe(true)
    if (assembled.ok) {
      expect(assembled.instructions.length).toBeLessThanOrEqual(
        STAGE8_CODE_GOLF_CHALLENGE.maxInstructions,
      )
      const run = runCpu(
        createCpuState({
          instructions: assembled.instructions,
          initialRam: assembled.initialRam,
        }),
        STAGE8_CODE_GOLF_CHALLENGE.maxCycles,
      )
      expect(run.status).toBe('halted')
      expect(run.finalState.outputText).toBe(STAGE8_CODE_GOLF_CHALLENGE.targetText)
      expect(run.cyclesExecuted).toBeLessThanOrEqual(
        STAGE8_CODE_GOLF_CHALLENGE.maxCycles,
      )
    }
  })

  it('guards against infinite JMP loops using maxCycles', () => {
    const assembled = assemble(`
      LOOP:
        NOP
        JMP LOOP
    `)
    expect(assembled.ok).toBe(true)
    if (assembled.ok) {
      const cpu = createCpuState({ instructions: assembled.instructions })
      const firstStep = stepCpu(cpu)
      expect(firstStep.trace.cycle).toBe(1)

      const run = runCpu(cpu, 25)
      expect(run.status).toBe('max_cycles_exceeded')
      expect(run.cyclesExecuted).toBe(25)
      expect(run.finalState.halted).toBe(false)
    }
  })

  it('verifies Stage 7 RAM patch target (25 + 17 = 42) and Stage 8 pointer bug fix', () => {
    const s7 = assemble(STAGE7_ADD_RAM_SOURCE)
    expect(s7.ok).toBe(true)
    if (s7.ok) {
      const patchedRam = [...s7.initialRam]
      patchedRam[0] = 25
      patchedRam[1] = 17
      const run42 = runCpu(
        createCpuState({
          instructions: s7.instructions,
          initialRam: patchedRam,
        }),
      )
      expect(run42.status).toBe('halted')
      expect(run42.finalState.outputBytes).toEqual([42])
      expect(run42.finalState.ram[2]).toBe(42)
    }

    const buggy = runAssemblySource(STAGE8_BUGGY_STARTER_SOURCE, 200)
    expect(buggy.ok).toBe(true)
    if (buggy.ok) {
      expect(buggy.run.finalState.outputText).toBe('ELLO WORLD')
    }
  })
})
