import { eq } from 'drizzle-orm'
import { getDatabase } from './database.ts'
import { orderLines } from './schema.ts'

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
