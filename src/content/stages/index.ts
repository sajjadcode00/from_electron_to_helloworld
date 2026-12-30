import { validateStageDefinition, type StageDefinition } from '../schema.ts'
import stage01 from './01-voltage-led.json'
import stage02 from './02-transistor-switch.json'
import stage03 from './03-logic-gates-nand.json'
import stage04 from './04-binary-adder.json'
import stage05 from './05-memory-clock.json'
import stage06 from './06-alu-8bit.json'
import stage07 from './07-mini-cpu.json'
import stage08 from './08-hello-world-cpu.json'

const RAW_STAGES: readonly unknown[] = [
  stage01,
  stage02,
  stage03,
  stage04,
  stage05,
  stage06,
  stage07,
  stage08,
]

function loadValidatedStages(): readonly StageDefinition[] {
  return RAW_STAGES.map((raw, index) => {
    const result = validateStageDefinition(raw)
    if (!result.ok) {
      throw new Error(
        `Invalid stage curriculum JSON at index ${index}: ${result.errors.join('; ')}`,
      )
    }
    return result.data
  }).sort((a, b) => a.order - b.order)
}

export const STAGES: readonly StageDefinition[] = loadValidatedStages()
