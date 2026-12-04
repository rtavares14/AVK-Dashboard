import { read, utils } from 'xlsx'
import type { ImportIssue } from '../model/importIssue.ts'

// What SheetJS reads from a cell
export type Cell = string | number | boolean | Date

export interface SheetRow {
  // The row number as Excel shows it
  rowNumber: number
  cells: Record<string, Cell>
}

export function cellText(value: Cell | undefined) {
  return String(value ?? '').trim()
}

// Reads the first sheet of an ERP export; row 1 holds the column names.
// Fully empty rows are skipped.
export function readSheet(
  content: Buffer,
  requiredColumns: string[],
): { ok: true; rows: SheetRow[] } | { ok: false; issues: ImportIssue[] } {
  const workbook = read(content, { cellDates: true })
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) {
    return { ok: false, issues: [{ path: 'file', message: 'has no sheets' }] }
  }
  const sheet = workbook.Sheets[sheetName]

  const [header = []] = utils.sheet_to_json<Cell[]>(sheet, { header: 1 })
  const columns = header.map((value) => cellText(value))
  const missing = requiredColumns.filter((column) => !columns.includes(column))
  if (missing.length > 0) {
    return {
      ok: false,
      issues: missing.map((column) => ({
        path: 'row 1',
        message: `has no "${column}" column`,
      })),
    }
  }

  const rows = utils
    .sheet_to_json<Record<string, Cell>>(sheet)
    .map((cells) => ({
      // SheetJS adds the 0-based sheet row to every row it reads
      // oxlint-disable-next-line eslint/no-underscore-dangle
      rowNumber: Number(cells.__rowNum__) + 1,
      cells,
    }))
  return { ok: true, rows }
}
