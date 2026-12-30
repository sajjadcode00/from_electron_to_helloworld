export interface GlossaryItem {
  readonly termEn: string
  readonly termFa: string
  readonly shortDefFa: string
}

export interface StageDefinition {
  readonly id: string
  readonly order: number
  readonly slug: string
  readonly titleFa: string
  readonly subtitleEn: string
  readonly badgeTitleFa: string
  readonly storyIntroFa: string
  readonly eeInsightFa: string
  readonly goalFa: string
  readonly hintsFa: readonly string[]
  readonly glossary: readonly GlossaryItem[]
  readonly presetConfig: Readonly<Record<string, unknown>>
  readonly successCriteria: Readonly<Record<string, unknown>>
  readonly completionNoteFa: string
  readonly furtherReadingFa?: string
}

export type ValidationResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly errors: readonly string[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

/**
 * Lightweight runtime validator for static Persian curriculum JSON files
 * stored in `src/content/stages/*.json`.
 */
export function validateStageDefinition(
  input: unknown,
): ValidationResult<StageDefinition> {
  const errors: string[] = []

  if (!isRecord(input)) {
    return { ok: false, errors: ['Stage JSON must be an object.'] }
  }

  if (
    typeof input.order !== 'number' ||
    !Number.isInteger(input.order) ||
    input.order < 1
  ) {
    errors.push('Field "order" must be a positive integer (>= 1).')
  }

  for (const field of [
    'id',
    'slug',
    'titleFa',
    'subtitleEn',
    'badgeTitleFa',
    'storyIntroFa',
    'eeInsightFa',
    'goalFa',
    'completionNoteFa',
  ] as const) {
    if (!isNonEmptyString(input[field])) {
      errors.push(`Field "${field}" must be a non-empty string.`)
    }
  }

  if (
    input.furtherReadingFa !== undefined &&
    !isNonEmptyString(input.furtherReadingFa)
  ) {
    errors.push(
      'Optional field "furtherReadingFa" must be a non-empty string when present.',
    )
  }

  if (!Array.isArray(input.hintsFa) || input.hintsFa.length < 2) {
    errors.push('Field "hintsFa" must be an array with at least 2 hints.')
  } else {
    input.hintsFa.forEach((hint, index) => {
      if (!isNonEmptyString(hint)) {
        errors.push(`Hint at index ${index} must be a non-empty string.`)
      }
    })
  }

  if (!Array.isArray(input.glossary) || input.glossary.length === 0) {
    errors.push('Field "glossary" must be a non-empty array.')
  } else {
    input.glossary.forEach((item, index) => {
      if (!isRecord(item)) {
        errors.push(`Glossary item at index ${index} must be an object.`)
        return
      }
      for (const key of ['termEn', 'termFa', 'shortDefFa'] as const) {
        if (!isNonEmptyString(item[key])) {
          errors.push(
            `Glossary item ${index} field "${key}" must be a non-empty string.`,
          )
        }
      }
    })
  }

  if (!isRecord(input.presetConfig)) {
    errors.push('Field "presetConfig" must be an object.')
  }

  if (!isRecord(input.successCriteria)) {
    errors.push('Field "successCriteria" must be an object.')
  }

  if (errors.length > 0) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    data: input as unknown as StageDefinition,
  }
}
