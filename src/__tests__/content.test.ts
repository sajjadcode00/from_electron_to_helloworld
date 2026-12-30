import { describe, expect, it } from 'vitest'
import { validateStageDefinition } from '../content/schema.ts'
import { STAGES } from '../content/stages/index.ts'

describe('8-stage Persian curriculum JSON content', () => {
  it('contains all 8 stages ordered sequentially 1..8 and passing schema validation', () => {
    expect(STAGES).toHaveLength(8)

    STAGES.forEach((stage, idx) => {
      const res = validateStageDefinition(stage)
      expect(res.ok).toBe(true)
      expect(stage.order).toBe(idx + 1)
      expect(stage.hintsFa.length).toBeGreaterThanOrEqual(2)
      expect(stage.glossary.length).toBeGreaterThanOrEqual(1)
    })
  })

  it('rejects malformed stage objects cleanly', () => {
    const bad = validateStageDefinition({
      id: '',
      order: 0,
      hintsFa: ['only-one'],
    })
    expect(bad.ok).toBe(false)
    if (!bad.ok) {
      expect(bad.errors.length).toBeGreaterThan(0)
    }
  })
})
