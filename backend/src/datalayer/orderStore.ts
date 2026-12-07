import { eq } from 'drizzle-orm'
import { getDatabase } from './database.ts'
import { orderLines } from './schema.ts'

// The bin of each line of one order; lines without a bin are left out
export function findOrderLineBinCodes(orderId: number) {
  return getDatabase()
    .select({ binCode: orderLines.binCode })
    .from(orderLines)
    .where(eq(orderLines.orderId, orderId))
    .all()
    .flatMap((line) => line.binCode ?? [])
}
