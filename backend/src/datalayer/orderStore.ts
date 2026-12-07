import { desc, eq } from 'drizzle-orm'
import { getDatabase } from './database.ts'
import { items, orderLines, orders } from './schema.ts'

export interface OrderProduct {
  entryNo: number | null
  itemNo: string
  description: string | null
  binCode: string | null
  itemClass: string | null
  quantity: number
}

export interface OrderWithProducts {
  id: number
  orderNo: string
  pickDate: string | null
  customerNo: string | null
  products: OrderProduct[]
}

export function findOrderLineBinCodes(orderId: number) {
  return getDatabase()
    .select({ binCode: orderLines.binCode })
    .from(orderLines)
    .where(eq(orderLines.orderId, orderId))
    .all()
    .flatMap((line) => line.binCode ?? [])
}

// Returns all orders, including their associated products.
export function findOrders(): OrderWithProducts[] {
  const database = getDatabase()

  const rows = database
    .select({
      orderId: orders.id,
      orderNo: orders.orderNo,
      pickDate: orders.pickDate,
      customerNo: orders.customerNo,
      lineId: orderLines.id,
      entryNo: orderLines.entryNo,
      itemNo: orderLines.itemNo,
      description: items.description,
      itemClass: items.valueClass,
      binCode: orderLines.binCode,
      quantity: orderLines.quantity,
    })
    .from(orders)
    .leftJoin(orderLines, eq(orderLines.orderId, orders.id))
    .leftJoin(items, eq(items.itemNo, orderLines.itemNo))
    .orderBy(desc(orders.pickDate), orders.orderNo, orderLines.id)
    .all()

  const orderMap = new Map<number, OrderWithProducts>()

  for (const row of rows) {
    let order = orderMap.get(row.orderId)

    if (!order) {
      order = {
        id: row.orderId,
        orderNo: row.orderNo ?? '',
        pickDate: row.pickDate,
        customerNo: row.customerNo,
        products: [],
      }

      orderMap.set(row.orderId, order)
    }

    if (row.lineId !== null && row.itemNo !== null) {
      order.products.push({
        entryNo: row.entryNo,
        itemNo: row.itemNo,
        description: row.description,
        binCode: row.binCode,
        itemClass: row.itemClass,
        quantity: row.quantity ?? 0,
      })
    }
  }

  return Array.from(orderMap.values())
// The bins of one order, each once; lines without a bin are left out
export function findOrderBinCodes(orderId: number) {
  return new Set(
    getDatabase()
      .select({ binCode: orderLines.binCode })
      .from(orderLines)
      .where(eq(orderLines.orderId, orderId))
      .all()
      .flatMap((line) => line.binCode ?? []),
  )
}
