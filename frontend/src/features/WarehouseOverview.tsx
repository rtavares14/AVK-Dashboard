import { useEffect, useState } from 'react'
import {
  getWarehouseOverview,
  type WarehouseOverview as WarehouseOverviewData,
} from '../services/warehouseService.ts'

export function WarehouseOverview() {
  const [data, setData] = useState<WarehouseOverviewData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getWarehouseOverview()
      .then(setData)
      .catch((err: Error) => setError(err.message))
  }, [])

  if (error) {
    return <div>Warehouse overview: failed to load ({error})</div>
  }

  return <div>Warehouse overview: {data ? data.warehouse : 'Loading...'}</div>
}
