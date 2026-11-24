import { getWarehouseData } from '../datalayer/erpDataSource.ts'

export function getWarehouseOverview() {
  return getWarehouseData()
}
