import type { z } from 'zod'
import type { ImportIssue } from '../model/importIssue.ts'
import {
  warehouseLayoutSchema,
  type WarehouseLayout,
} from '../model/warehouseLayout.ts'
import { writeLog } from '../middleware/requestLogger.ts'

export type ValidationResult =
  { ok: true; layout: WarehouseLayout } | { ok: false; issues: ImportIssue[] }

export function validateLayout(input: unknown): ValidationResult {
  const result = warehouseLayoutSchema.safeParse(input, { reportInput: true })
  if (result.success) {
    writeLog(
      'INFO',
      `validateLayout: Layout validation successful. ${result.data.rows.length} bins validated.`,
    )
    return { ok: true, layout: result.data }
  }
  const issues = result.error.issues.flatMap((issue) =>
    toImportIssues(input, issue),
  )
  writeLog(
    'INFO',
    `validateLayout: Layout validation failed. ${issues.length} issue(s): ${JSON.stringify(issues)}`,
  )
  return { ok: false, issues }
}

function toImportIssues(
  input: unknown,
  issue: z.core.$ZodIssue,
): ImportIssue[] {
  // Zod reports all unknown fields of an object as one issue
  if (issue.code === 'unrecognized_keys') {
    return issue.keys.map((key) => ({
      path: readablePath(input, [...issue.path, key]),
      message: 'is not a known field',
    }))
  }
  const isMissing = issue.code === 'invalid_type' && issue.input === undefined
  return [
    {
      path: readablePath(input, issue.path),
      message: isMissing ? 'is missing' : issue.message,
    },
  ]
}

// Names list items by their id, e.g. rows[A].racks[01].levels
function readablePath(input: unknown, path: PropertyKey[]) {
  let value: any = input
  let text = ''

  for (const key of path) {
    value = value?.[key]
    if (typeof key === 'number') {
      const id = value?.id ?? value?.bay
      text += `[${typeof id === 'string' ? id : key}]`
    } else {
      text += text === '' ? String(key) : `.${String(key)}`
    }
  }
  return text || 'file'
}
