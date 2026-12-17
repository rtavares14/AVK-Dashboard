import type { PlacementEntry } from '../../services/scenarioService.ts'

// Each bin's items, sorted and joined, so two bins compare as strings
function contents(placement: PlacementEntry[]) {
  const byBin = new Map<string, string[]>()
  for (const { binCode, itemNo } of placement)
    byBin.set(binCode, [...(byBin.get(binCode) ?? []), itemNo])
  return new Map(
    [...byBin].map(([bin, items]) => [bin, items.toSorted().join('\n')]),
  )
}

// Bins whose contents differ between two placements: the work to switch from one layout to the other
export function binsToMove(
  from: PlacementEntry[],
  to: PlacementEntry[],
): number {
  const a = contents(from)
  const b = contents(to)
  let count = 0
  for (const bin of new Set([...a.keys(), ...b.keys()]))
    if (a.get(bin) !== b.get(bin)) count++
  return count
}
