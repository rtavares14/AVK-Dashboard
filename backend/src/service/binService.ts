import { findCurrentLayout } from '../datalayer/layoutStore.ts'
import {
  knownItemNos,
  latestBinClasses,
  saveStockSnapshot,
} from '../datalayer/stockStore.ts'
import type { ImportIssue } from '../model/importIssue.ts'
import { cellText, readSheet } from './excelReader.ts'
import { writeLog } from '../middleware/requestLogger.ts'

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

// Rows left out on purpose: the ERP has bins outside the racks (KAST-1,
// SMIDSE, ...), items missing from the items file, and items it keeps linked
// to a bin with nothing in it (thousands in M-11-4-1, F-10-3-5, ...)
export interface SkippedRows {
  zeroQuantity: number
  unknownBin: number
  unknownItem: number
}

type ParseResult =
  | { ok: true; records: StockRecord[]; skipped: SkippedRows }
  | { ok: false; issues: ImportIssue[] }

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
  const skipped: SkippedRows = {
    zeroQuantity: 0,
    unknownBin: 0,
    unknownItem: 0,
  }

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
    } else if (quantity === 0) {
      skipped.zeroQuantity++
    } else if (!binCodes.has(binCode)) {
      skipped.unknownBin++
    } else if (!itemNos.has(itemNo)) {
      skipped.unknownItem++
    } else if (records.has(key)) {
      issues.push({ path, message: `repeats item ${itemNo} in ${binCode}` })
    } else {
      records.set(key, { binCode, itemNo, quantity })
    }
  }

  if (issues.length > 0) return { ok: false, issues }
  if (records.size === 0) {
    writeLog(
      'WARN',
      'parseBinsFile: No valid PICK zone records found for bins in the layout and imported items.',
    )
    return {
      ok: false,
      issues: [
        {
          path: 'file',
          message: `has no ${PICK_ZONE} rows for bins in the layout and imported items`,
        },
      ],
    }
  }
  writeLog(
    'INFO',
    `parseBinsFile: Parsing completed. ${records.size} stock records accepted. Skipped: ${skipped.zeroQuantity} zero-quantity, ${skipped.unknownBin} unknown-bin and ${skipped.unknownItem} unknown-item rows.`,
  )
  return { ok: true, records: [...records.values()], skipped }
}

// Today in the server's time zone, as YYYY-MM-DD
function today() {
  return new Date().toLocaleDateString('sv-SE')
}

// Nothing is saved unless the whole file is valid
export function importBinsFile(content: Buffer):
  | {
      ok: true
      stockCount: number
      snapshotDate: string
      skipped: SkippedRows
    }
  | { ok: false; issues: ImportIssue[] } {
  writeLog(
    'INFO',
    `importBinsFile: Starting stock import. File size: ${content.length} bytes.`,
  )

  const parsed = parseBinsFile(content)
  if (!parsed.ok) return parsed

  const snapshotDate = today()
  saveStockSnapshot(snapshotDate, parsed.records)
  writeLog(
    'INFO',
    `importBinsFile: Stock snapshot saved successfully for ${snapshotDate}. ${parsed.records.length} records imported. Skipped: ${parsed.skipped.zeroQuantity} zero-quantity, ${parsed.skipped.unknownBin} unknown-bin and ${parsed.skipped.unknownItem} unknown-item rows.`,
  )
  return {
    ok: true,
    stockCount: parsed.records.length,
    snapshotDate,
    skipped: parsed.skipped,
  }
}

export type BinType = 'A' | 'B' | 'C' | 'empty' | 'mixed'

// shortcut: a bin whose items are not all one of A, B or C (also only X, U or
// no class) counts as mixed; add an "other" type if that needs its own colour
export function binType(classes: (string | null)[]): BinType {
  const distinct = new Set(classes)
  if (distinct.size === 0) return 'empty'
  const [only] = distinct
  return distinct.size === 1 && (only === 'A' || only === 'B' || only === 'C')
    ? only
    : 'mixed'
}

// The type of every bin in the current layout, in the latest snapshot
export function binTypes(): Record<string, BinType> {
  const classesByBin = new Map<string, (string | null)[]>()
  for (const { binCode, valueClass } of latestBinClasses()) {
    classesByBin.set(binCode, [
      ...(classesByBin.get(binCode) ?? []),
      valueClass,
    ])
  }
  return Object.fromEntries(
    (findCurrentLayout()?.bins ?? []).map((bin) => [
      bin.code,
      binType(classesByBin.get(bin.code) ?? []),
    ]),
  )
}
