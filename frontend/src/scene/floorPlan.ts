import type { LayoutFile } from '../services/layoutService.ts'

// One location holds one EU pallet
export const PALLET = { width: 0.8, depth: 1.2 }
const SLOT = 0.9 // pallet plus clearance along the rack
const BEAM = 0.1
/** Every rack is this tall; its levels share the height, so more levels means lower levels. */
const RACK_HEIGHT = 6.25
const LEVEL_GAP = 0.25 // beam plus clearance above each pallet

export type Detail = 'racks' | 'levels' | 'bins'
export type Vec3 = [number, number, number]

export interface Box {
  /** Location ID: rack `A-01`, level `A-01-x-3`, bin `A-01-2-3` (row-bay-bin-level). */
  id: string
  /** 1-based level from the floor; racks span every level and have none. */
  level?: number
  position: Vec3
  size: Vec3
}

export interface RowLabel {
  text: string
  position: Vec3
}

export interface Warehouse {
  /** Most levels any rack has */
  maxLevels: number
  rowLabels: RowLabel[]
  outline: LayoutFile['outline']
  unloading: { x: number; z: number }
  boxes: Record<Detail, Box[]>
  center: Vec3
  size: { width: number; depth: number }
}

export function parseLayout(file: LayoutFile): Warehouse {
  const boxes: Record<Detail, Box[]> = { racks: [], levels: [], bins: [] }

  for (const row of file.rows) {
    for (const rect of row.racks) {
      const { levels } = rect
      const rackId = `${row.id}-${rect.bay}`
      // ponytail: racks run along z (bins line up along the depth), handle x-running racks if a layout ever has them
      const bins = rect.positions ?? Math.max(1, Math.round(rect.depth / SLOT))
      const slot = rect.depth / bins
      const cx = rect.x + rect.width / 2
      const cz = rect.z + rect.depth / 2

      const levelHeight = RACK_HEIGHT / levels
      const palletHeight = levelHeight - LEVEL_GAP
      const levelY = (l: number) => l * levelHeight + BEAM + palletHeight / 2
      boxes.racks.push({
        id: rackId,
        position: [cx, RACK_HEIGHT / 2, cz],
        size: [rect.width, RACK_HEIGHT, rect.depth],
      })

      for (let l = 0; l < levels; l++) {
        boxes.levels.push({
          id: `${rackId}-x-${l + 1}`,
          level: l + 1,
          position: [cx, levelY(l), cz],
          size: [rect.width, palletHeight, rect.depth],
        })
        for (let p = 0; p < bins; p++) {
          boxes.bins.push({
            id: `${rackId}-${p + 1}-${l + 1}`,
            level: l + 1,
            position: [cx, levelY(l), rect.z + (p + 0.5) * slot],
            size: [PALLET.depth, palletHeight, PALLET.width],
          })
        }
      }
    }
  }

  const rowLabels = labelRows(file.rows)
  const xs = file.outline.map(([x]) => x)
  const zs = file.outline.map(([, z]) => z)
  const size = {
    width: Math.max(...xs) - Math.min(...xs),
    depth: Math.max(...zs) - Math.min(...zs),
  }
  // Aim at mid rack height so the racks, not just the floor, sit centred in view.
  const center: Vec3 = [
    Math.min(...xs) + size.width / 2,
    RACK_HEIGHT / 2,
    Math.min(...zs) + size.depth / 2,
  ]
  return {
    maxLevels: maxLevels(file),
    rowLabels,
    outline: file.outline,
    unloading: file.unloading,
    boxes,
    center,
    size,
  }
}

/** IDs of the bins inside a rack (`A-01`), level (`A-01-x-3`) or bin (`A-01-2-3`). */
export function binsIn(id: string, detail: Detail, binIds: string[]) {
  if (detail === 'bins') return binIds.filter((bin) => bin === id)
  if (detail === 'racks')
    return binIds.filter((bin) => bin.startsWith(`${id}-`))
  const [rack, level] = id.split('-x-')
  return binIds.filter(
    (bin) => bin.startsWith(`${rack}-`) && bin.endsWith(`-${level}`),
  )
}

export function maxLevels(file: LayoutFile) {
  return Math.max(
    0,
    ...file.rows.flatMap((row) => row.racks.map((r) => r.levels)),
  )
}

const TOUCH = 0.05

/** One label per row, or per back-to-back pair (`A · B`), floating above the wall (min z) end. */
function labelRows(rows: LayoutFile['rows']): RowLabel[] {
  const groups = rows
    .map((row) => ({
      ids: [row.id],
      minX: Math.min(...row.racks.map((r) => r.x)),
      maxX: Math.max(...row.racks.map((r) => r.x + r.width)),
      minZ: Math.min(...row.racks.map((r) => r.z)),
      maxZ: Math.max(...row.racks.map((r) => r.z + r.depth)),
    }))
    .sort((a, b) => a.minX - b.minX)
  const merged: typeof groups = []
  for (const row of groups) {
    const pair = merged.find(
      (g) =>
        Math.abs(g.maxX - row.minX) < TOUCH &&
        g.minZ < row.maxZ &&
        row.minZ < g.maxZ,
    )
    if (!pair) {
      merged.push(row)
      continue
    }
    pair.ids.push(...row.ids)
    pair.maxX = row.maxX
    pair.minZ = Math.min(pair.minZ, row.minZ)
    pair.maxZ = Math.max(pair.maxZ, row.maxZ)
  }
  return merged.map((g) => ({
    text: g.ids.join(' · '),
    position: [(g.minX + g.maxX) / 2, RACK_HEIGHT, g.minZ - 0.6],
  }))
}

/** Detail level for a zoom relative to the default view. */
export function autoDetail(relativeZoom: number): Detail {
  if (relativeZoom >= 3.5) return 'bins'
  if (relativeZoom >= 1.8) return 'levels'
  return 'racks'
}
