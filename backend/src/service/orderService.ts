import { and, eq, isNull } from 'drizzle-orm'
import type { AppDatabase } from '../datalayer/database.ts'
import { items, orderLines, orders, stock } from '../datalayer/schema.ts'
import type { ParsedExcelFile } from './excelParserService.ts'

export interface WarehouseData {
  bins?: ParsedExcelFile
  items?: ParsedExcelFile
  picks: ParsedExcelFile
}

interface OrderGroup {
  orderNo: string
  pickDate: string | null
  rows: Record<string, unknown>[]
}

//Confirm that all strings are safe for storing in the database.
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

// Return the date of the pick.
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

// Helper method to return entry number.
function toEntryNo(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  const number = Number(value)
  return Number.isInteger(number) ? number : null
}

// Helper method to normalize the item number.
function normalizeItemNo(value: unknown): string {
  return toSafeString(value)
}

// Main method to import warehouse data.
export async function importWarehouseData(
  db: AppDatabase,
  data: WarehouseData,
): Promise<number> {
  return db.transaction((tx) => {
    const itemMap = new Map<
      string,
      { itemNo: string; description: string | null }
    >()

    function addItem(itemNoValue: unknown, descriptionValue?: unknown): void {
      const itemNo = normalizeItemNo(itemNoValue)

      if (!itemNo) {
        return // Cancel the method if no item number was found.
      }

      const description = toSafeString(descriptionValue) || null
      const existing = itemMap.get(itemNo)

      if (!existing) {
        // Check if the item doesn't exist already.
        itemMap.set(itemNo, { itemNo, description })
      } else if (!existing.description && description) {
        existing.description = description
      }
    }

    // Store item data in the database.
    if (data.items) {
      for (const row of data.items.data) {
        addItem(row['No.'], row['Description'])
      }
    }

    // Store bin data in the database.
    if (data.bins) {
      for (const row of data.bins.data) {
        addItem(row['Item No.'])
      }
    }

    // Store pick data in the database.
    for (const row of data.picks.data) {
      addItem(row['Item No.'], row['Description'])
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

    let stockImported = 0

    // Map the data from the bin XSLX-file.
    if (data.bins) {
      const stockRecords = data.bins.data
        .map((row) => ({
          binCode: toSafeString(row['Bin Code']),
          itemNo: normalizeItemNo(row['Item No.']),
          quantity: toNumber(row['Quantity (Base)']),
        }))
        .filter((row) => row.binCode !== '' && row.itemNo !== '')

      for (const record of stockRecords) {
        tx.insert(stock)
          .values(record)
          .onConflictDoUpdate({
            target: [stock.binCode, stock.itemNo],
            set: {
              quantity: record.quantity,
            },
          })
          .run()

        stockImported++
      }
    }

    const orderGroups = new Map<string, OrderGroup>()

    // Add data from the pick to the array.
    for (const row of data.picks.data) {
      const orderNo = toSafeString(row['Source No.'])
      const zoneCode = toSafeString(row['Zone Code'])
      const binCode = toSafeString(row['Bin Code'])

      // Ignore all instances of the binCode containing OUT.
      if (binCode.toUpperCase() === 'OUT') {
        continue
      }

      if (!orderNo.startsWith('SO') || !['PICK', 'SHIP'].includes(zoneCode)) {
        continue
      }

      const pickDate = toDate(row['Registering Date'])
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
        const itemNo = normalizeItemNo(row['Item No.'])

        if (!itemNo) continue

        const entryNo = toEntryNo(row['Entry No.'])
        const line = {
          orderId,
          entryNo,
          itemNo,
          binCode: toSafeString(row['Bin Code']) || null,
          quantity: Math.abs(toNumber(row['Quantity'])),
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

    return itemMap.size + stockImported + ordersImported + orderLinesImported
  })
}
