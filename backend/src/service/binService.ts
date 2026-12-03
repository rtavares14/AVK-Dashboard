import { findCurrentLayout } from '../datalayer/layoutStore.ts'
import { knownItemNos, saveStockSnapshot } from '../datalayer/stockStore.ts'
import type { ImportIssue } from '../model/importIssue.ts'
import { cellText, readSheet } from './excelReader.ts'

const ZONE_CODE = 'Zone Code'
const BIN_CODE = 'Bin Code'
const ITEM_NO = 'Item No.'
const QUANTITY = 'Quantity (Base)'

// Only the pick zone is in the layout
const PICK_ZONE = 'PICK'

interface StockRecord {
  binCode: string
  itemNo: string
  quantity: number
}

type ParseResult =
  { ok: true; records: StockRecord[] } | { ok: false; issues: ImportIssue[] }

// Reads the ERP bin contents export: one row per item in a bin
export function parseBinsFile(content: Buffer): ParseResult {
  const sheet = readSheet(content, [ZONE_CODE, BIN_CODE, ITEM_NO, QUANTITY])
  if (!sheet.ok) return sheet

  const layout = findCurrentLayout()
  if (!layout) {
    return {
      ok: false,
      issues: [{ path: 'file', message: 'needs a layout: import one first' }],
    }
  }
  const binCodes = new Set(layout.bins.map((bin) => bin.code))
  const itemNos = knownItemNos()

  const issues: ImportIssue[] = []
  const records = new Map<string, StockRecord>()

  for (const { rowNumber, cells } of sheet.rows) {
    if (cellText(cells[ZONE_CODE]).toUpperCase() !== PICK_ZONE) continue

    const path = `row ${rowNumber}`
    const binCode = cellText(cells[BIN_CODE])
    const itemNo = cellText(cells[ITEM_NO])
    const quantity = Number(cells[QUANTITY])
    const key = `${binCode}|${itemNo}`

    if (binCode === '') {
      issues.push({ path, message: `has no "${BIN_CODE}"` })
    } else if (itemNo === '') {
      issues.push({ path, message: `has no "${ITEM_NO}"` })
    } else if (cellText(cells[QUANTITY]) === '' || !Number.isFinite(quantity)) {
      issues.push({ path, message: `has no number in "${QUANTITY}"` })
    } else if (!binCodes.has(binCode)) {
      issues.push({ path, message: `bin ${binCode} is not in the layout` })
    } else if (!itemNos.has(itemNo)) {
      issues.push({ path, message: `item ${itemNo} is not imported` })
    } else if (records.has(key)) {
      issues.push({ path, message: `repeats item ${itemNo} in ${binCode}` })
    } else {
      records.set(key, { binCode, itemNo, quantity })
    }
  }

  if (issues.length > 0) return { ok: false, issues }
  if (records.size === 0) {
    return {
      ok: false,
      issues: [{ path: 'file', message: `has no ${PICK_ZONE} rows` }],
    }
  }
  return { ok: true, records: [...records.values()] }
}

// Today in the server's time zone, as YYYY-MM-DD
function today() {
  return new Date().toLocaleDateString('sv-SE')
}

// Nothing is saved unless the whole file is valid
export function importBinsFile(
  content: Buffer,
):
  | { ok: true; stockCount: number; snapshotDate: string }
  | { ok: false; issues: ImportIssue[] } {
  const parsed = parseBinsFile(content)
  if (!parsed.ok) return parsed

  const snapshotDate = today()
  saveStockSnapshot(snapshotDate, parsed.records)
  return { ok: true, stockCount: parsed.records.length, snapshotDate }
}
