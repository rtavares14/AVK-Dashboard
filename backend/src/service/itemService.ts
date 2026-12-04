import { saveItemClasses } from '../datalayer/itemStore.ts'
import type { ImportIssue } from '../model/importIssue.ts'
import { cellText, readSheet } from './excelReader.ts'

const ITEM_NO = 'No.'
const VALUE_CLASS = 'Value Class'

interface ItemRecord {
  itemNo: string
  valueClass: string | null
}

type ParseResult =
  { ok: true; records: ItemRecord[] } | { ok: false; issues: ImportIssue[] }

// Reads the ERP item export: one row per item number
export function parseItemsFile(content: Buffer): ParseResult {
  const sheet = readSheet(content, [ITEM_NO, VALUE_CLASS])
  if (!sheet.ok) return sheet

  const issues: ImportIssue[] = []
  const records = new Map<string, string | null>()

  for (const { rowNumber, cells } of sheet.rows) {
    const path = `row ${rowNumber}`
    const itemNo = cellText(cells[ITEM_NO])
    if (itemNo === '') {
      issues.push({ path, message: `has no "${ITEM_NO}"` })
    } else if (records.has(itemNo)) {
      issues.push({ path, message: `repeats item ${itemNo}` })
    } else {
      records.set(itemNo, cellText(cells[VALUE_CLASS]).toUpperCase() || null)
    }
  }

  if (issues.length > 0) return { ok: false, issues }
  if (records.size === 0) {
    return { ok: false, issues: [{ path: 'row 2', message: 'has no items' }] }
  }
  return {
    ok: true,
    records: [...records].map(([itemNo, valueClass]) => ({
      itemNo,
      valueClass,
    })),
  }
}

// Nothing is saved unless the whole file is valid
export function importItemsFile(
  content: Buffer,
): { ok: true; itemCount: number } | { ok: false; issues: ImportIssue[] } {
  const parsed = parseItemsFile(content)
  if (!parsed.ok) return parsed

  saveItemClasses(parsed.records)
  return { ok: true, itemCount: parsed.records.length }
}
