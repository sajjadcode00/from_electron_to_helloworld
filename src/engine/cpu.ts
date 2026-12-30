import { evaluateAlu } from './alu.ts'
import {
  RAM_SIZE,
  assemble,
  type AssembledInstruction,
  type RegisterIndex,
} from './assembler.ts'

export type CpuPhase = 'FETCH' | 'DECODE' | 'EXECUTE' | 'WRITEBACK'

export type CpuUnit =
  | 'pc'
  | 'ram'
  | 'ir'
  | 'alu'
  | 'registers'
  | 'output'
  | 'control'

export type CpuBus =
  | 'address_bus'
  | 'instruction_bus'
  | 'data_bus'
  | 'alu_bus'
  | 'io_bus'

export interface CpuFlags {
  readonly zero: boolean
  readonly carry: boolean
}

export interface CpuState {
  readonly registers: readonly [number, number, number, number]
  readonly pc: number
  readonly ir: number
  readonly flags: CpuFlags
  readonly halted: boolean
  readonly cycles: number
  readonly ram: readonly number[]
  readonly instructions: readonly AssembledInstruction[]
  readonly outputBytes: readonly number[]
  readonly outputText: string
}

export interface CpuTrace {
  readonly cycle: number
  readonly pcBefore: number
  readonly pcAfter: number
  readonly ir: number
  readonly instructionText: string
  readonly phases: readonly [CpuPhase, CpuPhase, CpuPhase, CpuPhase]
  readonly activeUnits: readonly CpuUnit[]
  readonly activeBuses: readonly CpuBus[]
  readonly actionSummary: string
}

export interface CpuStepResult {
  readonly nextState: CpuState
  readonly trace: CpuTrace
}

export interface CpuRunResult {
  readonly status: 'halted' | 'max_cycles_exceeded'
  readonly finalState: CpuState
  readonly traces: readonly CpuTrace[]
  readonly cyclesExecuted: number
}

const ALL_PHASES: readonly [CpuPhase, CpuPhase, CpuPhase, CpuPhase] = [
  'FETCH',
  'DECODE',
  'EXECUTE',
  'WRITEBACK',
]

function isPrintableAscii(byte: number): boolean {
  return (byte >= 0x20 && byte <= 0x7e) || byte === 0x0a
}

function setRegister(
  regs: readonly [number, number, number, number],
  index: RegisterIndex,
  value: number,
): readonly [number, number, number, number] {
  const next: [number, number, number, number] = [
    regs[0],
    regs[1],
    regs[2],
    regs[3],
  ]
  next[index] = value & 0xff
  return next
}

export function createCpuState(config: {
  readonly instructions: readonly AssembledInstruction[]
  readonly initialRam?: readonly number[]
}): CpuState {
  const ram = new Array<number>(RAM_SIZE).fill(0)
  if (config.initialRam) {
    for (let i = 0; i < Math.min(RAM_SIZE, config.initialRam.length); i++) {
      ram[i] = config.initialRam[i] & 0xff
    }
  }

  return {
    registers: [0, 0, 0, 0],
    pc: 0,
    ir: 0,
    flags: { zero: false, carry: false },
    halted: false,
    cycles: 0,
    ram,
    instructions: config.instructions,
    outputBytes: [],
    outputText: '',
  }
}

/**
 * Executes a single fetch-decode-execute-writeback cycle of the 8-bit CPU.
 *
 * Architectural notes:
 * - Separate instruction memory (`instructions[]`) indexed by `PC`, and 32-byte data `RAM` (`0..31`).
 * - Register-indirect `LDIX` masks addresses to 5 bits (`addr & 0x1f`) matching the 32-byte RAM bus.
 * - Loads (`LDI`, `MOV`, `LD`, `LDIX`) and ALU instructions update the `zero` flag so `JZ`/`JNZ`
 *   work directly after reading memory or computing results.
 */
export function stepCpu(state: CpuState): CpuStepResult {
  if (state.halted) {
    return {
      nextState: state,
      trace: {
        cycle: state.cycles,
        pcBefore: state.pc,
        pcAfter: state.pc,
        ir: state.ir,
        instructionText: 'HLT',
        phases: ALL_PHASES,
        activeUnits: ['control'],
        activeBuses: [],
        actionSummary: 'CPU is already halted.',
      },
    }
  }

  if (state.pc < 0 || state.pc >= state.instructions.length) {
    const nextState: CpuState = {
      ...state,
      halted: true,
    }
    return {
      nextState,
      trace: {
        cycle: state.cycles,
        pcBefore: state.pc,
        pcAfter: state.pc,
        ir: state.ir,
        instructionText: 'OUT_OF_BOUNDS',
        phases: ALL_PHASES,
        activeUnits: ['pc', 'control'],
        activeBuses: ['address_bus'],
        actionSummary: `PC=${state.pc} out of bounds; CPU halted safely.`,
      },
    }
  }

  const inst = state.instructions[state.pc]
  const pcBefore = state.pc
  const cycle = state.cycles + 1
  const ir = inst.word

  let registers = state.registers
  let pc = state.pc + 1
  let flags = state.flags
  let halted = false
  let ram = state.ram
  let outputBytes = state.outputBytes
  let outputText = state.outputText

  const activeUnits: CpuUnit[] = ['pc', 'ir', 'control']
  const activeBuses: CpuBus[] = ['instruction_bus']
  let actionSummary = ''

  switch (inst.opcode) {
    case 'NOP':
      actionSummary = 'NOP: no operation.'
      break

    case 'HLT':
      halted = true
      pc = pcBefore
      actionSummary = 'HLT: execution halted.'
      break

    case 'LDI': {
      const rd = inst.regA ?? 0
      const imm = (inst.imm ?? 0) & 0xff
      registers = setRegister(registers, rd, imm)
      flags = { ...flags, zero: imm === 0 }
      activeUnits.push('registers')
      activeBuses.push('data_bus')
      actionSummary = `LDI: R${rd} <- ${imm}`
      break
    }

    case 'MOV': {
      const rd = inst.regA ?? 0
      const rs = inst.regB ?? 0
      const val = registers[rs]
      registers = setRegister(registers, rd, val)
      flags = { ...flags, zero: val === 0 }
      activeUnits.push('registers')
      activeBuses.push('data_bus')
      actionSummary = `MOV: R${rd} <- R${rs} (${val})`
      break
    }

    case 'LD': {
      const rd = inst.regA ?? 0
      const addr = (inst.imm ?? 0) & 0x1f
      const val = ram[addr] & 0xff
      registers = setRegister(registers, rd, val)
      flags = { ...flags, zero: val === 0 }
      activeUnits.push('ram', 'registers')
      activeBuses.push('address_bus', 'data_bus')
      actionSummary = `LD: R${rd} <- RAM[${addr}] (${val})`
      break
    }

    case 'LDIX': {
      const rd = inst.regA ?? 0
      const rs = inst.regB ?? 0
      const addr = registers[rs] & 0x1f
      const val = ram[addr] & 0xff
      registers = setRegister(registers, rd, val)
      flags = { ...flags, zero: val === 0 }
      activeUnits.push('ram', 'registers')
      activeBuses.push('address_bus', 'data_bus')
      actionSummary = `LDIX: R${rd} <- RAM[R${rs}=${addr}] (${val})`
      break
    }

    case 'ST': {
      const rs = inst.regA ?? 0
      const addr = (inst.imm ?? 0) & 0x1f
      const val = registers[rs] & 0xff
      const nextRam = [...ram]
      nextRam[addr] = val
      ram = nextRam
      activeUnits.push('registers', 'ram')
      activeBuses.push('address_bus', 'data_bus')
      actionSummary = `ST: RAM[${addr}] <- R${rs} (${val})`
      break
    }

    case 'ADD':
    case 'SUB':
    case 'AND':
    case 'OR':
    case 'XOR': {
      const rd = inst.regA ?? 0
      const rs = inst.regB ?? 0
      const aluRes = evaluateAlu(inst.opcode, registers[rd], registers[rs])
      registers = setRegister(registers, rd, aluRes.result)
      flags = {
        zero: aluRes.zero,
        carry:
          inst.opcode === 'ADD' || inst.opcode === 'SUB'
            ? aluRes.carry === 1
            : flags.carry,
      }
      activeUnits.push('registers', 'alu')
      activeBuses.push('alu_bus', 'data_bus')
      actionSummary = `${inst.opcode}: R${rd} <- ${aluRes.result} (Z=${aluRes.zero ? 1 : 0}, C=${flags.carry ? 1 : 0})`
      break
    }

    case 'ADDI':
    case 'SUBI': {
      const rd = inst.regA ?? 0
      const imm = (inst.imm ?? 0) & 0xff
      const op = inst.opcode === 'ADDI' ? 'ADD' : 'SUB'
      const aluRes = evaluateAlu(op, registers[rd], imm)
      registers = setRegister(registers, rd, aluRes.result)
      flags = {
        zero: aluRes.zero,
        carry: aluRes.carry === 1,
      }
      activeUnits.push('registers', 'alu')
      activeBuses.push('alu_bus', 'data_bus')
      actionSummary = `${inst.opcode}: R${rd} <- ${aluRes.result} (Z=${aluRes.zero ? 1 : 0}, C=${flags.carry ? 1 : 0})`
      break
    }

    case 'JMP': {
      const target = inst.imm ?? 0
      pc = target
      activeBuses.push('address_bus')
      actionSummary = `JMP: PC <- ${target}`
      break
    }

    case 'JZ': {
      const target = inst.imm ?? 0
      if (flags.zero) {
        pc = target
        activeBuses.push('address_bus')
        actionSummary = `JZ: Zero=1 -> PC <- ${target}`
      } else {
        actionSummary = `JZ: Zero=0 -> continue to PC=${pc}`
      }
      break
    }

    case 'JNZ': {
      const target = inst.imm ?? 0
      if (!flags.zero) {
        pc = target
        activeBuses.push('address_bus')
        actionSummary = `JNZ: Zero=0 -> PC <- ${target}`
      } else {
        actionSummary = `JNZ: Zero=1 -> continue to PC=${pc}`
      }
      break
    }

    case 'OUT': {
      const rs = inst.regA ?? 0
      const byte = registers[rs] & 0xff
      outputBytes = [...outputBytes, byte]
      if (isPrintableAscii(byte)) {
        outputText = outputText + String.fromCharCode(byte)
      }
      activeUnits.push('registers', 'output')
      activeBuses.push('io_bus', 'data_bus')
      actionSummary = isPrintableAscii(byte)
        ? `OUT: port <- R${rs} (${byte} '${String.fromCharCode(byte)}')`
        : `OUT: port <- R${rs} (${byte})`
      break
    }
  }

  const nextState: CpuState = {
    registers,
    pc,
    ir,
    flags,
    halted,
    cycles: cycle,
    ram,
    instructions: state.instructions,
    outputBytes,
    outputText,
  }

  return {
    nextState,
    trace: {
      cycle,
      pcBefore,
      pcAfter: pc,
      ir,
      instructionText: inst.source,
      phases: ALL_PHASES,
      activeUnits,
      activeBuses,
      actionSummary,
    },
  }
}

/**
 * Runs the CPU until `HLT` or `maxCycles` is reached so infinite loops
 * cannot freeze the browser UI.
 */
export function runCpu(state: CpuState, maxCycles = 200): CpuRunResult {
  let current = state
  const traces: CpuTrace[] = []
  let executed = 0

  while (!current.halted && executed < maxCycles) {
    const step = stepCpu(current)
    current = step.nextState
    traces.push(step.trace)
    executed++
  }

  return {
    status: current.halted ? 'halted' : 'max_cycles_exceeded',
    finalState: current,
    traces,
    cyclesExecuted: executed,
  }
}

export const STAGE7_ADD_RAM_SOURCE = `; Stage 7 Demo: Add two bytes from RAM and output result
.data 0, 5, 7
LD R0, 0      ; R0 = RAM[0] (5)
LD R1, 1      ; R1 = RAM[1] (7)
ADD R0, R1    ; R0 = R0 + R1 (12)
ST R0, 2      ; RAM[2] = 12
OUT R0        ; Send 12 to output port
HLT`

export const STAGE8_BUGGY_STARTER_SOURCE = `; Stage 8 Puzzle: Fix the subtle pointer bug so RAM prints "HELLO WORLD"
.data 16, "HELLO WORLD", 0
LDI R0, 17       ; BUG: Does RAM[17] point to the first letter 'H'?
LOOP:
  LDIX R1, [R0]  ; Load ASCII byte at RAM[R0]
  JZ DONE        ; Stop at null terminator (0)
  OUT R1         ; Print ASCII character
  ADDI R0, 1     ; Advance RAM pointer
  JMP LOOP       ; Repeat for next character
DONE:
  HLT`

export const STAGE8_HELLO_WORLD_SOURCE = `; Stage 8 Finale: Print null-terminated "HELLO WORLD" from RAM
.data 16, "HELLO WORLD", 0
LDI R0, 16       ; Pointer to string start in RAM
LOOP:
  LDIX R1, [R0]  ; Load ASCII byte at RAM[R0]
  JZ DONE        ; Stop at null terminator (0)
  OUT R1         ; Print ASCII character
  ADDI R0, 1     ; Advance RAM pointer
  JMP LOOP       ; Repeat for next character
DONE:
  HLT`

export interface CodeGolfChallenge {
  readonly id: string
  readonly targetText: string
  readonly maxInstructions: number
  readonly maxCycles: number
  readonly optimalSource: string
}

export const STAGE8_CODE_GOLF_CHALLENGE: CodeGolfChallenge = {
  id: 'ieee-compact',
  targetText: 'IEEE',
  maxInstructions: 7,
  maxCycles: 24,
  optimalSource: `; Code Golf: Print "IEEE" using a compact RAM loop (7 instructions, 24 cycles)
.data 24, "IEEE", 0
LDI R0, 24
LOOP:
  LDIX R1, [R0]
  JZ DONE
  OUT R1
  ADDI R0, 1
  JMP LOOP
DONE:
  HLT`,
}

export function runAssemblySource(
  source: string,
  maxCycles = 200,
):
  | { readonly ok: false; readonly errors: ReturnType<typeof assemble> }
  | { readonly ok: true; readonly run: CpuRunResult } {
  const assembled = assemble(source)
  if (!assembled.ok) {
    return { ok: false, errors: assembled }
  }
  const initialState = createCpuState({
    instructions: assembled.instructions,
    initialRam: assembled.initialRam,
  })
  return {
    ok: true,
    run: runCpu(initialState, maxCycles),
  }
}
