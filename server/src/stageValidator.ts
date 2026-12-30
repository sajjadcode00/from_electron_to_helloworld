import { z } from 'zod'
import { evaluateCircuit } from '../../src/engine/circuit.ts'
import { evaluateTransistor } from '../../src/engine/transistor.ts'
import {
  NAND_MIN_GATE_BUDGETS,
  verifyNandOnlySolution,
  type GateCircuitGraph,
} from '../../src/engine/gates.ts'
import {
  fullAdder,
  halfAdder,
  rippleCarryAdder4Bit,
} from '../../src/engine/adder.ts'
import {
  stepRegister8Bit,
  stepSRLatch,
  type Register8BitState,
} from '../../src/engine/memory.ts'
import { evaluateAlu } from '../../src/engine/alu.ts'
import { assemble } from '../../src/engine/assembler.ts'
import {
  STAGE7_ADD_RAM_SOURCE,
  STAGE8_CODE_GOLF_CHALLENGE,
  createCpuState,
  runAssemblySource,
  runCpu,
} from '../../src/engine/cpu.ts'
import type { Bit } from '../../src/engine/index.ts'

export interface StageValidationOutcome {
  readonly ok: boolean
  readonly precisionAchieved: boolean
  readonly codeGolfBonus: boolean
  readonly golfInstructions: number | null
  readonly golfCycles: number | null
  readonly errorFa?: string
}

const bitSchema = z.union([z.literal(0), z.literal(1)])

const stage1Schema = z.object({
  voltageV: z.number().finite().min(0).max(24),
  resistanceOhm: z.number().finite().min(1).max(1_000_000),
  switchClosed: z.boolean(),
})

const stage2Schema = z.object({
  cutoffGateV: z.number().finite().min(0).max(5).optional(),
  switchOnGateV: z.number().finite().min(0).max(5).optional(),
  inverterZeroGateV: z.number().finite().min(0).max(5),
  inverterOneGateV: z.number().finite().min(0).max(5),
})

const gateNodeSchema = z.object({
  id: z.string().min(1).max(32),
  gate: z.enum(['NOT', 'AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR']),
  inputs: z.array(z.string().min(1).max(32)).min(1).max(2),
})

const gateGraphSchema = z.object({
  inputs: z.array(z.string().min(1).max(16)).min(1).max(4),
  nodes: z.array(gateNodeSchema).min(1).max(16),
  output: z.string().min(1).max(32),
})

const stage3Schema = z.object({
  notCircuit: gateGraphSchema,
  andCircuit: gateGraphSchema,
  orCircuit: gateGraphSchema,
})

const stage4Schema = z.object({
  a4: z.number().int().min(0).max(15),
  b4: z.number().int().min(0).max(15),
  cin4: bitSchema.default(0),
  halfA: bitSchema.optional(),
  halfB: bitSchema.optional(),
  fullA: bitSchema.optional(),
  fullB: bitSchema.optional(),
  fullCin: bitSchema.optional(),
})

const stage5Schema = z.object({
  srTests: z
    .array(
      z.object({
        prevQ: bitSchema,
        s: bitSchema,
        r: bitSchema,
      }),
    )
    .max(20)
    .optional(),
  registerSequence: z
    .array(
      z.object({
        value: z.number().int().min(0).max(255),
        writeEnable: z.union([bitSchema, z.boolean()]),
        clk: bitSchema,
        reset: bitSchema.optional(),
      }),
    )
    .min(2)
    .max(32),
})

const aluCaseSchema = z.object({
  op: z.enum(['PASS_B', 'ADD', 'SUB', 'AND', 'OR', 'XOR', 'NOT', 'SHL']),
  a: z.number().int().min(0).max(255),
  b: z.number().int().min(0).max(255),
})

const stage6CompoundSchema = z.object({
  asciiCase: aluCaseSchema,
  zeroCarry: aluCaseSchema,
  borrow: aluCaseSchema,
})

const stage6Schema = z.union([stage6CompoundSchema, aluCaseSchema])

const stage7Schema = z.object({
  ram0: z.number().int().min(1).max(255),
  ram1: z.number().int().min(1).max(255),
})

const stage8Schema = z.object({
  assemblySource: z.string().min(1).max(8000),
  golfSource: z.string().min(1).max(8000).optional(),
})

function fail(errorFa: string): StageValidationOutcome {
  return {
    ok: false,
    precisionAchieved: false,
    codeGolfBonus: false,
    golfInstructions: null,
    golfCycles: null,
    errorFa,
  }
}

function succeed(opts?: {
  readonly precisionAchieved?: boolean
  readonly codeGolfBonus?: boolean
  readonly golfInstructions?: number | null
  readonly golfCycles?: number | null
}): StageValidationOutcome {
  return {
    ok: true,
    precisionAchieved: opts?.precisionAchieved ?? true,
    codeGolfBonus: opts?.codeGolfBonus ?? false,
    golfInstructions: opts?.golfInstructions ?? null,
    golfCycles: opts?.golfCycles ?? null,
  }
}

export function validateStageSubmission(
  stageId: number,
  rawPayload: unknown,
): StageValidationOutcome {
  switch (stageId) {
    case 1: {
      const parsed = stage1Schema.safeParse(rawPayload)
      if (!parsed.success) {
        return fail('داده‌های ارسالی برای مرحلهٔ ۱ نامعتبر است.')
      }
      const res = evaluateCircuit({
        voltageV: parsed.data.voltageV,
        resistanceOhm: parsed.data.resistanceOhm,
        switchClosed: parsed.data.switchClosed,
        ledVfV: 2.0,
      })
      if (!res.switchClosed) {
        return fail('کلید مدار باز است؛ برای عبور جریان کلید را ببندید.')
      }
      if (res.status === 'burned') {
        return fail('جریان بیش از حد مجاز باعث سوختن LED شد.')
      }
      if (res.status !== 'optimal' || res.currentMa < 10 || res.currentMa > 15) {
        return fail('جریان مدار باید در بازهٔ هدف 10 تا 15 میلی‌آمپر قرار بگیرد.')
      }
      return succeed({ precisionAchieved: true })
    }

    case 2: {
      const parsed = stage2Schema.safeParse(rawPayload)
      if (!parsed.success) {
        return fail('داده‌های ارسالی برای مرحلهٔ ۲ نامعتبر است.')
      }
      const { cutoffGateV, switchOnGateV, inverterZeroGateV, inverterOneGateV } =
        parsed.data
      if (cutoffGateV !== undefined) {
        const cut = evaluateTransistor({ mode: 'switch', vGateV: cutoffGateV })
        if (cut.conducting) {
          return fail('ولتاژ ناحیهٔ قطع باید کمتر از آستانهٔ 2.0V باشد.')
        }
      }
      if (switchOnGateV !== undefined) {
        const onRes = evaluateTransistor({
          mode: 'switch',
          vGateV: switchOnGateV,
        })
        if (!onRes.ledLit) {
          return fail('در حالت کلید روشن، ولتاژ گیت باید کانال MOSFET را هدایت کند.')
        }
      }
      const invZero = evaluateTransistor({
        mode: 'inverter',
        vGateV: inverterZeroGateV,
      })
      const invOne = evaluateTransistor({
        mode: 'inverter',
        vGateV: inverterOneGateV,
      })
      if (
        invZero.inputLogic !== 0 ||
        invZero.outputLogic !== 1 ||
        invOne.inputLogic !== 1 ||
        invOne.outputLogic !== 0
      ) {
        return fail('هر دو انتقال معکوس‌گر (0 → 1 و 1 → 0) باید تأیید شوند.')
      }
      return succeed({ precisionAchieved: true })
    }

    case 3: {
      const parsed = stage3Schema.safeParse(rawPayload)
      if (!parsed.success) {
        return fail('مدارهای NOT، AND و OR برای مرحلهٔ ۳ کامل نیستند.')
      }
      const { notCircuit, andCircuit, orCircuit } = parsed.data
      const vNot = verifyNandOnlySolution('NOT', notCircuit as GateCircuitGraph)
      const vAnd = verifyNandOnlySolution('AND', andCircuit as GateCircuitGraph)
      const vOr = verifyNandOnlySolution('OR', orCircuit as GateCircuitGraph)

      if (!vNot.ok || !vNot.passed) {
        return fail(
          vNot.error === 'cycle_detected'
            ? 'در مدار NOT حلقهٔ بازخورد (Cycle) وجود دارد.'
            : 'مدار NOT فقط با NAND جدول درستی را پاس نکرد.',
        )
      }
      if (!vAnd.ok || !vAnd.passed) {
        return fail(
          vAnd.error === 'cycle_detected'
            ? 'در مدار AND حلقهٔ بازخورد (Cycle) وجود دارد.'
            : 'مدار AND فقط با NAND جدول درستی را پاس نکرد.',
        )
      }
      if (!vOr.ok || !vOr.passed) {
        return fail(
          vOr.error === 'cycle_detected'
            ? 'در مدار OR حلقهٔ بازخورد (Cycle) وجود دارد.'
            : 'مدار OR فقط با NAND جدول درستی را پاس نکرد.',
        )
      }

      const precisionAchieved =
        notCircuit.nodes.length <= NAND_MIN_GATE_BUDGETS.NOT &&
        andCircuit.nodes.length <= NAND_MIN_GATE_BUDGETS.AND &&
        orCircuit.nodes.length <= NAND_MIN_GATE_BUDGETS.OR

      return succeed({ precisionAchieved })
    }

    case 4: {
      const parsed = stage4Schema.safeParse(rawPayload)
      if (!parsed.success) {
        return fail('ورودی‌های جمع‌کنندهٔ ۴ بیتی نامعتبر است.')
      }
      const d = parsed.data
      if (d.halfA !== undefined && d.halfB !== undefined) {
        if (halfAdder(d.halfA, d.halfB).carry !== 1) {
          return fail('در نیم‌جمع‌کننده هنوز تولید Carry = 1 رخ نداده است.')
        }
      }
      if (
        d.fullA !== undefined &&
        d.fullB !== undefined &&
        d.fullCin !== undefined
      ) {
        const fa = fullAdder(d.fullA, d.fullB, d.fullCin)
        if (fa.sum !== 1 || fa.carry !== 1) {
          return fail('حالت 1 + 1 + 1 در تمام‌جمع‌کننده تأیید نشد.')
        }
      }

      const ripple = rippleCarryAdder4Bit(d.a4, d.b4, d.cin4)
      if (ripple.sum !== 2 || ripple.cout !== 1) {
        return fail('پازل جمع‌کنندهٔ ۴ بیتی باید به Sum = 0010 (2) و Cout = 1 برسد.')
      }
      return succeed({ precisionAchieved: true })
    }

    case 5: {
      const parsed = stage5Schema.safeParse(rawPayload)
      if (!parsed.success) {
        return fail('دنبالهٔ کلاک و تست حافظه برای مرحلهٔ ۵ نامعتبر است.')
      }
      if (parsed.data.srTests) {
        let sawSet = false
        let sawReset = false
        let sawForbidden = false
        for (const t of parsed.data.srTests) {
          const r = stepSRLatch(t.prevQ, t.s, t.r)
          if (r.status === 'set') sawSet = true
          if (r.status === 'reset') sawReset = true
          if (r.status === 'invalid_forbidden') sawForbidden = true
        }
        if (!sawSet || !sawReset || !sawForbidden) {
          return fail('هر سه وضعیت Set، Reset و حالت ممنوع SR Latch باید بررسی شوند.')
        }
      }

      let regState: Register8BitState = { value: 0, prevClk: 0 }
      let loadedTarget = false
      let retainedTarget = false

      for (const step of parsed.data.registerSequence) {
        const res = stepRegister8Bit(
          regState,
          step.value,
          step.writeEnable,
          step.clk as Bit,
          step.reset ?? 0,
        )
        regState = res.nextState
        if (res.event === 'loaded' && regState.value === 0x48) {
          loadedTarget = true
          retainedTarget = false
        } else if (
          loadedTarget &&
          res.risingEdge &&
          !step.writeEnable &&
          step.value !== 0x48 &&
          regState.value === 0x48
        ) {
          retainedTarget = true
        }
      }

      if (!loadedTarget || !retainedTarget) {
        return fail(
          'ابتدا بایت 0x48 را با WE=1 ذخیره کنید و سپس با تغییر ورودی و WE=0، حفظ مقدار را در لبهٔ کلاک اثبات کنید.',
        )
      }
      return succeed({ precisionAchieved: true })
    }

    case 6: {
      const parsed = stage6Schema.safeParse(rawPayload)
      if (!parsed.success) {
        return fail('ورودی‌های عملیات ALU نامعتبر است.')
      }

      if ('asciiCase' in parsed.data) {
        const r1 = evaluateAlu(
          parsed.data.asciiCase.op,
          parsed.data.asciiCase.a,
          parsed.data.asciiCase.b,
        )
        const r2 = evaluateAlu(
          parsed.data.zeroCarry.op,
          parsed.data.zeroCarry.a,
          parsed.data.zeroCarry.b,
        )
        const r3 = evaluateAlu(
          parsed.data.borrow.op,
          parsed.data.borrow.a,
          parsed.data.borrow.b,
        )
        const asciiOk =
          (r1.op === 'OR' || r1.op === 'XOR') &&
          r1.a === 65 &&
          r1.result === 97
        const zcOk = r2.zero && r2.carry === 1
        const borrowOk = r3.op === 'SUB' && r3.carry === 1

        if (!asciiOk || !zcOk || !borrowOk) {
          return fail(
            'هر سه مأموریت ALU (تبدیل ASCII، پرچم ZERO+CARRY و Borrow در SUB) باید صحیح باشد.',
          )
        }
        return succeed({ precisionAchieved: true })
      }

      const r = evaluateAlu(parsed.data.op, parsed.data.a, parsed.data.b)
      const matchesAnyTarget =
        ((r.op === 'OR' || r.op === 'XOR') && r.a === 65 && r.result === 97) ||
        (r.zero && r.carry === 1) ||
        (r.op === 'SUB' && r.carry === 1)

      if (!matchesAnyTarget) {
        return fail('خروجی عملیات ALU با شرط هدف مرحله مطابقت ندارد.')
      }
      return succeed({ precisionAchieved: true })
    }

    case 7: {
      const parsed = stage7Schema.safeParse(rawPayload)
      if (!parsed.success) {
        return fail('مقادیر RAM[0] و RAM[1] باید اعداد صحیح مثبت باشند.')
      }
      const assembled = assemble(STAGE7_ADD_RAM_SOURCE)
      if (!assembled.ok) {
        return fail('خطا در اسمبل کردن برنامهٔ مرحلهٔ ۷.')
      }
      const ram = [...assembled.initialRam]
      ram[0] = parsed.data.ram0 & 0xff
      ram[1] = parsed.data.ram1 & 0xff
      const run = runCpu(
        createCpuState({ instructions: assembled.instructions, initialRam: ram }),
        200,
      )
      if (
        run.status !== 'halted' ||
        run.finalState.outputBytes[0] !== 42 ||
        run.finalState.ram[2] !== 42
      ) {
        return fail('مجموع RAM[0] + RAM[1] باید دقیقاً برابر ۴۲ شود و پردازنده HLT کند.')
      }
      return succeed({ precisionAchieved: true })
    }

    case 8: {
      const parsed = stage8Schema.safeParse(rawPayload)
      if (!parsed.success) {
        return fail('کد اسمبلی مرحلهٔ ۸ نامعتبر است.')
      }
      const mainRes = runAssemblySource(parsed.data.assemblySource, 200)
      if (!mainRes.ok) {
        const firstErr = !mainRes.errors.ok ? mainRes.errors.errors[0] : undefined
        return fail(
          firstErr
            ? `خطای اسمبلی در خط ${firstErr.line}: ${firstErr.message}`
            : 'خطا در اسمبل کردن کد.',
        )
      }
      if (mainRes.run.status === 'max_cycles_exceeded') {
        return fail('برنامه وارد حلقهٔ بی‌نهایت شد و پس از ۲۰۰ سیکل متوقف گردید.')
      }
      if (
        !mainRes.run.finalState.halted ||
        mainRes.run.finalState.outputText !== 'HELLO WORLD'
      ) {
        return fail(
          `خروجی پردازنده باید دقیقاً "HELLO WORLD" باشد (خروجی فعلی: "${mainRes.run.finalState.outputText}").`,
        )
      }

      let codeGolfBonus = false
      let golfInstructions: number | null = null
      let golfCycles: number | null = null

      if (parsed.data.golfSource) {
        const golfRes = runAssemblySource(parsed.data.golfSource, 200)
        if (
          golfRes.ok &&
          golfRes.run.status === 'halted' &&
          golfRes.run.finalState.halted &&
          golfRes.run.finalState.outputText ===
            STAGE8_CODE_GOLF_CHALLENGE.targetText &&
          golfRes.run.finalState.instructions.length <=
            STAGE8_CODE_GOLF_CHALLENGE.maxInstructions &&
          golfRes.run.cyclesExecuted <= STAGE8_CODE_GOLF_CHALLENGE.maxCycles
        ) {
          codeGolfBonus = true
          golfInstructions = golfRes.run.finalState.instructions.length
          golfCycles = golfRes.run.cyclesExecuted
        }
      }

      return succeed({
        precisionAchieved: true,
        codeGolfBonus,
        golfInstructions,
        golfCycles,
      })
    }

    default:
      return fail('شمارهٔ مرحله نامعتبر است.')
  }
}
