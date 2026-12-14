import { useEffect, useMemo, useState } from 'react'
import { getBinStock, type BinStock } from '../services/binService.ts'
import type { PlacementEntry } from '../services/scenarioService.ts'
import { changeKey } from './useScenarios.ts'

export type PlacementStock = Map<string, BinStock>

export function usePlacementStock(
  placement: PlacementEntry[] | null,
): PlacementStock {
  const [stock, setStock] = useState<BinStock[] | null>(null)

  useEffect(() => {
    if (!placement) return undefined
    let current = true
    getBinStock().then(
      (result) => {
        if (current) setStock(result.stock)
      },
      () => {
        if (current) setStock(null)
      },
    )
    return () => {
      current = false
    }
  }, [placement])

  return useMemo(() => {
    const byKey: PlacementStock = new Map()
    if (!placement || !stock || stock.length !== placement.length) return byKey
    placement.forEach((entry, index) => {
      const row = stock[index]
      if (row.itemNo === entry.itemNo) {
        byKey.set(changeKey(entry.itemNo, entry.binCode), row)
      }
    })
    return byKey
  }, [placement, stock])
}
