export type RegisterIndex = 0 | 1 | 2 | 3

export type Opcode =
  | 'NOP'
  | 'LDI'
  | 'MOV'
  | 'LD'
  | 'LDIX'
  | 'ST'
  | 'ADD'
  | 'SUB'
  | 'ADDI'
  | 'SUBI'
  | 'AND'
  | 'OR'
  | 'XOR'
  | 'JMP'
  | 'JZ'
  | 'JNZ'
  | 'OUT'
  | 'HLT'

export const OPCODE_CODES: Readonly<Record<Opcode, number>> = {
  NOP: 0,
  LDI: 1,
  MOV: 2,
  LD: 3,
  LDIX: 4,
  ST: 5,
  ADD: 6,
  SUB: 7,
  ADDI: 8,
  SUBI: 9,
  AND: 10,
  OR: 11,
  XOR: 12,
  JMP: 13,
  JZ: 14,
  JNZ: 15,
  OUT: 16,
  HLT: 17,
}

export const RAM_SIZE = 32

export interface AssembledInstruction {
  readonly address: number
  readonly line: number
  readonly source: string
  readonly opcode: Opcode
  readonly regA?: RegisterIndex
  readonly regB?: RegisterIndex
  readonly imm?: number
  readonly targetLabel?: string
  /** 16-bit encoded word: [15..11]=opcode(5b), [10..9]=regA(2b), [8]=0, [7..0]=imm/addr/regB(8b). */
  readonly word: number
  readonly hex: string
  readonly binary: string
}

export interface AssemblerError {
  readonly line: number
  readonly message: string
  readonly source: string
}

export type AssembleResult =
  | {
      readonly ok: true
      readonly instructions: readonly AssembledInstruction[]
      readonly initialRam: readonly number[]
      readonly labels: Readonly<Record<string, number>>
    }
  | {
      readonly ok: false
      readonly errors: readonly AssemblerError[]
    }

interface ParsedStmt {
  readonly address: number
  readonly line: number
  readonly source: string
  readonly opcode: Opcode
  readonly operands: readonly string[]
}

const VALID_REGISTERS: Readonly<Record<string, RegisterIndex>> = {
  R0: 0,
  R1: 1,
  R2: 2,
  R3: 3,
}

function stripComment(line: string): string {
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      inQuotes = !inQuotes
    } else if (ch === ';' && !inQuotes) {
      return line.slice(0, i)
    }
  }
  return line
}

function parseRegister(token: string): RegisterIndex | null {
  const upper = token.trim().toUpperCase()
  return upper in VALID_REGISTERS ? VALID_REGISTERS[upper] : null
}

function parseIndirectRegister(token: string): RegisterIndex | null {
  const trimmed = token.trim()
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) {
    return null
  }
  return parseRegister(trimmed.slice(1, -1))
}

function parseNumberLiteral(token: string): number | null {
  const trimmed = token.trim()
  if (/^0x[0-9a-fA-F]+$/i.test(trimmed)) {
    return Number.parseInt(trimmed.slice(2), 16)
  }
  if (/^0b[01]+$/i.test(trimmed)) {
    return Number.parseInt(trimmed.slice(2), 2)
  }
  if (/^-?\d+$/.test(trimmed)) {
    return Number.parseInt(trimmed, 10)
  }
  if (trimmed.length === 3 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.charCodeAt(1) & 0xff
  }
  return null
}

function tokenizeOperands(raw: string): string[] {
  const tokens: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (ch === '"') {
      inQuotes = !inQuotes
      current += ch
    } else if (ch === ',' && !inQuotes) {
      if (current.trim().length > 0) {
        tokens.push(current.trim())
      }
      current = ''
    } else {
      current += ch
    }
  }
  if (current.trim().length > 0) {
    tokens.push(current.trim())
  }
  return tokens
}

function encodeInstruction(
  opcode: Opcode,
  regA: RegisterIndex = 0,
  low8 = 0,
): { word: number; hex: string; binary: string } {
  const opCodeNum = OPCODE_CODES[opcode] & 0x1f
  const rA = regA & 0x03
  const imm8 = low8 & 0xff
  const word = ((opCodeNum << 11) | (rA << 9) | imm8) >>> 0
  const hex = `0x${word.toString(16).toUpperCase().padStart(4, '0')}`
  const opBits = opCodeNum.toString(2).padStart(5, '0')
  const regBits = rA.toString(2).padStart(2, '0')
  const lowBits = imm8.toString(2).padStart(8, '0')
  const binary = `${opBits}_${regBits}_0_${lowBits}`
  return { word, hex, binary }
}

/**
 * Two-pass assembler for the mini 8-bit CPU.
 * Supports `;` comments, `LABEL:` definitions, decimal/hex (`0x48`)/binary (`0b1010`),
 * and `.data <addr>, "STRING", 0` RAM initialization directives.
 */
export function assemble(
  sourceText: string,
  initialRamOverride?: readonly number[],
): AssembleResult {
  const lines = sourceText.split(/\r?\n/)
  const errors: AssemblerError[] = []
  const labels: Record<string, number> = {}
  const statements: ParsedStmt[] = []
  const ram = new Array<number>(RAM_SIZE).fill(0)

  if (initialRamOverride) {
    for (let i = 0; i < Math.min(RAM_SIZE, initialRamOverride.length); i++) {
      ram[i] = initialRamOverride[i] & 0xff
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1
    const rawLine = lines[i]
    let clean = stripComment(rawLine).trim()
    if (clean.length === 0) {
      continue
    }

    // Handle optional label prefix (e.g., "LOOP:" or "LOOP: LDI R0, 1")
    while (true) {
      const colonIdx = clean.indexOf(':')
      if (colonIdx === -1) {
        break
      }
      const beforeColon = clean.slice(0, colonIdx).trim()
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(beforeColon)) {
        break
      }
      const labelName = beforeColon.toUpperCase()
      if (labelName in labels) {
        errors.push({
          line: lineNum,
          message: `Duplicate label "${beforeColon}".`,
          source: rawLine,
        })
      } else {
        labels[labelName] = statements.length
      }
      clean = clean.slice(colonIdx + 1).trim()
      if (clean.length === 0) {
        break
      }
    }

    if (clean.length === 0) {
      continue
    }

    if (clean.toLowerCase().startsWith('.data')) {
      const rest = clean.slice(5).trim()
      const parts = tokenizeOperands(rest)
      if (parts.length < 2) {
        errors.push({
          line: lineNum,
          message: '.data requires a start address and at least one byte or string.',
          source: rawLine,
        })
        continue
      }
      const startAddr = parseNumberLiteral(parts[0])
      if (startAddr === null || startAddr < 0 || startAddr >= RAM_SIZE) {
        errors.push({
          line: lineNum,
          message: `Invalid .data start address "${parts[0]}" (must be 0..${RAM_SIZE - 1}).`,
          source: rawLine,
        })
        continue
      }

      let cursor = startAddr
      for (let p = 1; p < parts.length; p++) {
        const item = parts[p]
        if (item.startsWith('"') && item.endsWith('"') && item.length >= 2) {
          const text = item.slice(1, -1)
          for (let c = 0; c < text.length; c++) {
            if (cursor >= RAM_SIZE) {
              errors.push({
                line: lineNum,
                message: `.data exceeds ${RAM_SIZE}-byte RAM capacity.`,
                source: rawLine,
              })
              break
            }
            ram[cursor++] = text.charCodeAt(c) & 0xff
          }
        } else {
          const num = parseNumberLiteral(item)
          if (num === null || num < 0 || num > 255) {
            errors.push({
              line: lineNum,
              message: `Invalid .data byte value "${item}" (expected 0..255 or "string").`,
              source: rawLine,
            })
            continue
          }
          if (cursor >= RAM_SIZE) {
            errors.push({
              line: lineNum,
              message: `.data exceeds ${RAM_SIZE}-byte RAM capacity.`,
              source: rawLine,
            })
            break
          }
          ram[cursor++] = num & 0xff
        }
      }
      continue
    }

    const firstSpace = clean.search(/\s/)
    const mnemonicRaw =
      firstSpace === -1 ? clean : clean.slice(0, firstSpace)
    const mnemonic = mnemonicRaw.toUpperCase()
    const restOperands =
      firstSpace === -1 ? '' : clean.slice(firstSpace + 1).trim()
    const operands =
      restOperands.length === 0 ? [] : tokenizeOperands(restOperands)

    if (!(mnemonic in OPCODE_CODES)) {
      errors.push({
        line: lineNum,
        message: `Unknown instruction "${mnemonicRaw}".`,
        source: rawLine,
      })
      continue
    }

    statements.push({
      address: statements.length,
      line: lineNum,
      source: rawLine.trim(),
      opcode: mnemonic as Opcode,
      operands,
    })
  }

  const instructions: AssembledInstruction[] = []

  for (const stmt of statements) {
    const { opcode, operands, line, source, address } = stmt

    const pushError = (message: string) => {
      errors.push({ line, message, source })
    }

    switch (opcode) {
      case 'NOP':
      case 'HLT': {
        if (operands.length !== 0) {
          pushError(`${opcode} takes no operands.`)
          break
        }
        const enc = encodeInstruction(opcode, 0, 0)
        instructions.push({ address, line, source, opcode, ...enc })
        break
      }

      case 'OUT': {
        if (operands.length !== 1) {
          pushError('OUT requires 1 register operand (e.g. OUT R0).')
          break
        }
        const rs = parseRegister(operands[0])
        if (rs === null) {
          pushError(`Invalid register "${operands[0]}".`)
          break
        }
        const enc = encodeInstruction(opcode, rs, 0)
        instructions.push({ address, line, source, opcode, regA: rs, ...enc })
        break
      }

      case 'MOV':
      case 'ADD':
      case 'SUB':
      case 'AND':
      case 'OR':
      case 'XOR': {
        if (operands.length !== 2) {
          pushError(`${opcode} requires 2 register operands (Rd, Rs).`)
          break
        }
        const rd = parseRegister(operands[0])
        const rs = parseRegister(operands[1])
        if (rd === null || rs === null) {
          pushError(`Invalid register in "${operands.join(', ')}".`)
          break
        }
        const enc = encodeInstruction(opcode, rd, rs)
        instructions.push({
          address,
          line,
          source,
          opcode,
          regA: rd,
          regB: rs,
          ...enc,
        })
        break
      }

      case 'LDIX': {
        if (operands.length !== 2) {
          pushError('LDIX requires Rd, [Rs] (e.g. LDIX R1, [R0]).')
          break
        }
        const rd = parseRegister(operands[0])
        const rs = parseIndirectRegister(operands[1])
        if (rd === null || rs === null) {
          pushError(`Invalid LDIX operands "${operands.join(', ')}".`)
          break
        }
        const enc = encodeInstruction(opcode, rd, rs)
        instructions.push({
          address,
          line,
          source,
          opcode,
          regA: rd,
          regB: rs,
          ...enc,
        })
        break
      }

      case 'LDI':
      case 'ADDI':
      case 'SUBI': {
        if (operands.length !== 2) {
          pushError(`${opcode} requires Rd, imm (0..255).`)
          break
        }
        const rd = parseRegister(operands[0])
        const imm = parseNumberLiteral(operands[1])
        if (rd === null) {
          pushError(`Invalid register "${operands[0]}".`)
          break
        }
        if (imm === null || imm < 0 || imm > 255) {
          pushError(`Immediate "${operands[1]}" must be in range 0..255.`)
          break
        }
        const enc = encodeInstruction(opcode, rd, imm)
        instructions.push({
          address,
          line,
          source,
          opcode,
          regA: rd,
          imm,
          ...enc,
        })
        break
      }

      case 'LD':
      case 'ST': {
        if (operands.length !== 2) {
          pushError(`${opcode} requires Reg, addr (0..${RAM_SIZE - 1}).`)
          break
        }
        const reg = parseRegister(operands[0])
        const addr = parseNumberLiteral(operands[1])
        if (reg === null) {
          pushError(`Invalid register "${operands[0]}".`)
          break
        }
        if (addr === null || addr < 0 || addr >= RAM_SIZE) {
          pushError(
            `RAM address "${operands[1]}" must be in range 0..${RAM_SIZE - 1}.`,
          )
          break
        }
        const enc = encodeInstruction(opcode, reg, addr)
        instructions.push({
          address,
          line,
          source,
          opcode,
          regA: reg,
          imm: addr,
          ...enc,
        })
        break
      }

      case 'JMP':
      case 'JZ':
      case 'JNZ': {
        if (operands.length !== 1) {
          pushError(`${opcode} requires 1 label or instruction address.`)
          break
        }
        const targetRaw = operands[0].trim()
        const numeric = parseNumberLiteral(targetRaw)
        let targetAddr: number | null = null
        let targetLabel: string | undefined

        if (numeric !== null) {
          if (numeric < 0 || numeric > 255) {
            pushError(`Jump address "${targetRaw}" out of range 0..255.`)
            break
          }
          targetAddr = numeric
        } else {
          const upper = targetRaw.toUpperCase()
          if (!(upper in labels)) {
            pushError(`Undefined label "${targetRaw}".`)
            break
          }
          targetAddr = labels[upper]
          targetLabel = upper
        }

        const enc = encodeInstruction(opcode, 0, targetAddr)
        instructions.push({
          address,
          line,
          source,
          opcode,
          imm: targetAddr,
          targetLabel,
          ...enc,
        })
        break
      }
    }
  }

  if (errors.length > 0) {
    errors.sort((a, b) => a.line - b.line)
    return { ok: false, errors }
  }

  return {
    ok: true,
    instructions,
    initialRam: ram,
    labels,
  }
}
