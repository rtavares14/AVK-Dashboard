import { and, eq, inArray, isNull } from 'drizzle-orm'
import { getDatabase } from '../datalayer/database.ts'
import type { AppDatabase } from '../datalayer/database.ts'
import { items, orderLines, orders } from '../datalayer/schema.ts'
import type { ImportIssue } from '../model/importIssue.ts'
import { cellText, readSheet } from './excelReader.ts'
import { writeLog } from '../middleware/requestLogger.ts'

const SOURCE_NO = 'Source No.'
const ZONE_CODE = 'Zone Code'
const BIN_CODE = 'Bin Code'
const ITEM_NO = 'Item No.'
const DESCRIPTION = 'Description'
const REGISTERING_DATE = 'Registering Date'
const ENTRY_NO = 'Entry No.'
const QUANTITY = 'Quantity'
const ENTRY_TYPE = 'Entry Type'
const LOCATION_CODE = 'Location Code'

const REQUIRED_COLUMNS = [
  REGISTERING_DATE,
  ENTRY_TYPE,
  LOCATION_CODE,
  ZONE_CODE,
  BIN_CODE,
  ITEM_NO,
  DESCRIPTION,
  QUANTITY,
  SOURCE_NO,
  ENTRY_NO,
]

interface OrderGroup {
  orderNo: string
  pickDate: string | null
  rows: Record<string, unknown>[]
}

type ParseResult =
  | { ok: true; rows: Record<string, unknown>[] }
  | { ok: false; issues: ImportIssue[] }

function parsePicksFile(content: Buffer, needsDate: boolean): ParseResult {
  const sheet = readSheet(
    content,
    needsDate
      ? REQUIRED_COLUMNS
      : REQUIRED_COLUMNS.filter((column) => column !== REGISTERING_DATE),
  )

  if (!sheet.ok) {
    writeLog(
      'WARN',
      `parsePicksFile: Spreadsheet structure validation failed: ${JSON.stringify(sheet)}`,
    )
    return sheet
  }

  const issues: ImportIssue[] = []
  const rows: Record<string, unknown>[] = []

  for (const { rowNumber, cells } of sheet.rows) {
    const path = `row ${rowNumber}`

    const orderNo = cellText(cells[SOURCE_NO])
    const itemNo = cellText(cells[ITEM_NO])
    const quantity = cellText(cells[QUANTITY])

    if (orderNo === '') {
      issues.push({
        path,
        message: `has no "${SOURCE_NO}"`,
      })
    } else if (itemNo === '') {
      issues.push({
        path,
        message: `has no "${ITEM_NO}"`,
      })
    } else if (quantity === '' || !Number.isFinite(Number(quantity))) {
      issues.push({
        path,
        message: `has no number in "${QUANTITY}"`,
      })
    } else {
      rows.push(cells)
    }
  }

  if (issues.length > 0) {
    return { ok: false, issues }
  }

  if (rows.length === 0) {
    writeLog('WARN', 'parsePicksFile: Spreadsheet contains no valid data rows.')
    return {
      ok: false,
      issues: [{ path: 'file', message: 'has no data rows' }],
    }
  }
  writeLog('INFO', `parsePicksFile: Successfully parsed ${rows.length} rows.`)
  return { ok: true, rows }
}

function toSafeString(value: unknown): string {
  if (typeof value === 'string') return value.trim()

  if (typeof value === 'number' || typeof value === 'bigint') {
    return String(value)
  }

  if (typeof value === 'boolean') return String(value)

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString()
  }

  return ''
}

function toDate(value: unknown): string | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getFullYear()
    const month = String(value.getMonth() + 1).padStart(2, '0')
    const day = String(value.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
  }

  const dateString = toSafeString(value)
  return dateString ? dateString.slice(0, 10) : null
}

function toNumber(value: unknown): number {
  const number = Number(value ?? 0)
  return Number.isFinite(number) ? number : 0
}

function toEntryNo(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  const number = Number(value)
  return Number.isInteger(number) ? number : null
}

function normalizeItemNo(value: unknown): string {
  return toSafeString(value)
}

// `date` puts every order on that day instead of its "Registering Date".
export async function importOrdersFile(
  content: Buffer,
  date?: string,
): Promise<
  | {
      ok: true
      orderCount: number
      rowsImported: number
    }
  | {
      ok: false
      issues: ImportIssue[]
    }
> {
  writeLog(
    'INFO',
    `importOrdersFile: Starting order import. File size: ${content.length} bytes.`,
  )

  const parsed = parsePicksFile(content, date === undefined)

  if (!parsed.ok) return parsed
  writeLog(
    'INFO',
    `importOrdersFile: File validation successful. ${parsed.rows.length} rows parsed.`,
  )
  const imported = importOrderRows(getDatabase(), parsed.rows, date)

  return {
    ok: true,
    orderCount: imported.orderCount,
    rowsImported: imported.rowsImported,
  }
}

function importOrderRows(
  db: AppDatabase,
  picks: Record<string, unknown>[],
  date?: string,
): {
  orderCount: number
  rowsImported: number
} {
  writeLog(
    'INFO',
    `importOrderRows: Starting database import for ${picks.length} spreadsheet rows.`,
  )
  return db.transaction((tx) => {
    // A chosen day gets exactly the orders of this file.
    if (date !== undefined) {
      const onDay = tx
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.pickDate, date))
      tx.delete(orderLines).where(inArray(orderLines.orderId, onDay)).run()
      tx.delete(orders).where(eq(orders.pickDate, date)).run()
    }

    const itemMap = new Map<
      string,
      { itemNo: string; description: string | null; valueClass: string | null }
    >()
    writeLog(
      'INFO',
      `importOrderRows: Processing ${itemMap.size} unique items.`,
    )
    function addItem(
      itemNoValue: unknown,
      descriptionValue?: unknown,
      valueClassValue?: unknown,
    ): void {
      const itemNo = normalizeItemNo(itemNoValue)

      if (!itemNo) {
        return
      }

      const description = toSafeString(descriptionValue) || null
      const existing = itemMap.get(itemNo)
      const valueClass = toSafeString(valueClassValue) || null

      if (!existing) {
        itemMap.set(itemNo, { itemNo, description, valueClass })
      } else {
        if (!existing.description && description) {
          existing.description = description
        }

        if (!existing.valueClass && valueClass) {
          existing.valueClass = valueClass
        }
      }
    }

    for (const row of picks) {
      addItem(row[ITEM_NO], row[DESCRIPTION])
    }

    for (const item of itemMap.values()) {
      tx.insert(items)
        .values(item)
        .onConflictDoUpdate({
          target: items.itemNo,
          set: {
            description: item.description,
          },
        })
        .run()
    }

    const orderGroups = new Map<string, OrderGroup>()

    for (const row of picks) {
      const orderNo = toSafeString(row[SOURCE_NO])
      const zoneCode = toSafeString(row[ZONE_CODE])
      const binCode = toSafeString(row[BIN_CODE])

      // Ignore OUT rows because they are the counterpart of an existing pick.
      if (binCode.toUpperCase() === 'OUT') {
        continue
      }

      if (!orderNo.startsWith('SO') || (binCode && zoneCode !== 'PICK')) {
        continue
      }

      const pickDate = date ?? toDate(row[REGISTERING_DATE])
      const groupKey = `${orderNo}\u0000${pickDate ?? ''}`

      if (!orderGroups.has(groupKey)) {
        orderGroups.set(groupKey, {
          orderNo,
          pickDate,
          rows: [],
        })
      }

      orderGroups.get(groupKey)?.rows.push(row)
    }
    writeLog(
      'INFO',
      `importOrderRows: Identified ${orderGroups.size} order group(s).`,
    )

    let ordersImported = 0
    let orderLinesImported = 0

    for (const group of orderGroups.values()) {
      const existingOrder = tx
        .select({ id: orders.id })
        .from(orders)
        .where(
          and(
            eq(orders.orderNo, group.orderNo),
            group.pickDate === null
              ? isNull(orders.pickDate)
              : eq(orders.pickDate, group.pickDate),
          ),
        )
        .get()

      let orderId = existingOrder?.id

      if (orderId === undefined) {
        tx.insert(orders)
          .values({
            orderNo: group.orderNo,
            pickDate: group.pickDate,
            customerNo: null,
          })
          .onConflictDoNothing()
          .run()

        const insertedOrder = tx
          .select({ id: orders.id })
          .from(orders)
          .where(
            and(
              eq(orders.orderNo, group.orderNo),
              group.pickDate === null
                ? isNull(orders.pickDate)
                : eq(orders.pickDate, group.pickDate),
            ),
          )
          .get()

        if (!insertedOrder) {
          throw new Error(
            `Could not find or create order ${group.orderNo} (${group.pickDate ?? 'no date'}).`,
          )
        }

        orderId = insertedOrder.id
      }

      ordersImported++

      for (const row of group.rows) {
        const itemNo = normalizeItemNo(row[ITEM_NO])

        if (!itemNo) continue

        const entryNo = toEntryNo(row[ENTRY_NO])
        const line = {
          orderId,
          entryNo,
          itemNo,
          binCode: toSafeString(row[BIN_CODE]) || null,
          quantity: Math.abs(toNumber(row[QUANTITY])),
        }

        if (entryNo === null) {
          tx.insert(orderLines).values(line).run()
        } else {
          tx.insert(orderLines)
            .values(line)
            .onConflictDoUpdate({
              target: orderLines.entryNo,
              set: {
                orderId: line.orderId,
                itemNo: line.itemNo,
                binCode: line.binCode,
                quantity: line.quantity,
              },
            })
            .run()
        }

        orderLinesImported++
      }
    }
    writeLog(
      'INFO',
      `importOrderRows: Database transaction completed. ${ordersImported} orders and ${orderLinesImported} order lines imported. ${itemMap.size} unique items processed.`,
    )
    return {
      orderCount: ordersImported,
      rowsImported: itemMap.size + ordersImported + orderLinesImported,
    }
  })
}
