import type { z } from 'zod'
import {
  warehouseLayoutSchema,
  type WarehouseLayout,
} from '../model/warehouseLayout.ts'

export interface LayoutIssue {
  path: string
  message: string
}

export type ValidationResult =
  { ok: true; layout: WarehouseLayout } | { ok: false; issues: LayoutIssue[] }

export function validateLayout(input: unknown): ValidationResult {
  const result = warehouseLayoutSchema.safeParse(input, { reportInput: true })
  if (result.success) {
    return { ok: true, layout: result.data }
  }
  const issues = result.error.issues.flatMap((issue) =>
    toLayoutIssues(input, issue),
  )
  return { ok: false, issues }
}

function toLayoutIssues(
  input: unknown,
  issue: z.core.$ZodIssue,
): LayoutIssue[] {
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
