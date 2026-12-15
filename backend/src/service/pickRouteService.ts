import { findCurrentLayout } from '../datalayer/layoutStore.ts'
import { findOrderBinLines, findOrdersOnDate } from '../datalayer/orderStore.ts'
import { findSettings } from '../datalayer/settingsStore.ts'
import {
  buildAisleGraph,
  closestPoint,
  distance,
  shortestPath,
  type Point,
  type Segment,
} from './aisleGraph.ts'
import { writeLog } from '../middleware/requestLogger.ts'

// One bin the forklift visits; levels of one position share a floor point
export interface Stop {
  binCode: string
  point: Point
  // Seconds the forklift stands here: lifting to the level once, then
  // handling once per different item
  levelS: number
  handlingS: number
}

// Estimated seconds to pick one order, and what they are made of (FAVK-009)
interface PickTime {
  // Bins visited; bins the layout does not have are not counted
  binCount: number
  driveS: number
  returnDriveS: number
  levelS: number
  handlingS: number
  dockS: number
  totalS: number
}

export interface Route {
  stops: Stop[]
  // Dock -> stops -> dock, only along the aisles
  path: Point[]
  lengthM: number
  // Bins of the order that the layout does not have
  unknownBinCodes: string[]
  pickTime: PickTime
}

// Returns the stops in the order the forklift visits them
export type PickSequenceStrategy = (stops: Stop[]) => Stop[]

// A-01-1-2 before A-01-1-10: row, bay, position, level
export const byBinCode: PickSequenceStrategy = (stops) =>
  stops.toSorted((a, b) =>
    a.binCode.localeCompare(b.binCode, undefined, { numeric: true }),
  )

// Racks have their length along y, so they are picked from aisles along y
function stopPoint(binCentre: Point, aisles: Segment[]): Point {
  const pickAisles = aisles.filter(
    ([start, end]) => Math.abs(end.y - start.y) > Math.abs(end.x - start.x),
  )
  const options = pickAisles.map((aisle) => closestPoint(binCentre, aisle))
  if (options.length === 0) throw new Error('The layout has no pick aisles.')
  return options.reduce((a, b) =>
    distance(binCentre, a) <= distance(binCentre, b) ? a : b,
  )
}

function pathLength(path: Point[]): number {
  let lengthM = 0
  for (let index = 1; index < path.length; index++) {
    lengthM += distance(path[index - 1], path[index])
  }
  return lengthM
}

export type Relocations = ReadonlyMap<string, string>

export function relocationKey(itemNo: string, binCode: string) {
  return `${itemNo}\u0000${binCode}`
}

const NO_RELOCATIONS: Relocations = new Map()

// What every order of a day shares, so a day loads the layout once
type PlanContext = ReturnType<typeof loadPlanContext>

export function loadPlanContext(relocations: Relocations = NO_RELOCATIONS) {
  writeLog(
    'INFO',
    'loadPlanContext: Loading warehouse layout and picking settings.',
  )
  const layout = findCurrentLayout()
  if (!layout) {
    writeLog(
      'WARN',
      'loadPlanContext: Cannot load route context because no warehouse layout has been imported.',
    )
    throw new Error('No layout has been imported yet.')
  }

  const aisles: Segment[] = layout.aisles.map((aisle) => [
    { x: aisle.x1M, y: aisle.y1M },
    { x: aisle.x2M, y: aisle.y2M },
  ])
  const racks = new Map(layout.racks.map((rack) => [rack.code, rack]))
  const bins = new Map(layout.bins.map((bin) => [bin.code, bin]))
  const positionCounts = new Map<string, number>()
  for (const bin of layout.bins) {
    const count = positionCounts.get(bin.rackCode) ?? 0
    positionCounts.set(bin.rackCode, Math.max(count, bin.position))
  }
  const dock = { x: layout.layout.dockXM, y: layout.layout.dockYM }
  const dockOnAisle = aisles
    .map((aisle) => closestPoint(dock, aisle))
    .reduce((a, b) => (distance(dock, a) <= distance(dock, b) ? a : b))
  const settings = findSettings()
  return {
    aisles,
    racks,
    bins,
    positionCounts,
    dock,
    dockOnAisle,
    settings,
    relocations,
  }
}

export function planOrderRoute(
  orderId: number,
  strategy: PickSequenceStrategy = byBinCode,
  context: PlanContext = loadPlanContext(),
): Route {
  const {
    aisles,
    racks,
    bins,
    positionCounts,
    dock,
    dockOnAisle,
    settings,
    relocations,
  } = context
  // The different items of each bin; the same item on two lines is one pick
  const binItems = new Map<string, Set<string>>()
  for (const line of findOrderBinLines(orderId)) {
    const binCode =
      relocations.get(relocationKey(line.itemNo, line.binCode)) ?? line.binCode
    binItems.set(binCode, (binItems.get(binCode) ?? new Set()).add(line.itemNo))
  }
  writeLog(
    'INFO',
    `planOrderRoute: Order ${orderId} contains ${binItems.size} distinct bin locations.`,
  )
  const stops: Stop[] = []
  const unknownBinCodes: string[] = []
  let levelS = 0
  for (const [binCode, itemNos] of binItems) {
    const bin = bins.get(binCode)
    const rack = bin && racks.get(bin.rackCode)
    if (!bin || !rack) {
      unknownBinCodes.push(binCode)
      writeLog(
        'WARN',
        `planOrderRoute: Order ${orderId} references unknown bin ${binCode}.`,
      )
      continue
    }
    const positionLengthM = rack.lengthM / positionCounts.get(rack.code)!
    const binCentre = {
      x: rack.xM + rack.widthM / 2,
      y: rack.yM + (bin.position - 0.5) * positionLengthM,
    }
    const stopLevelS = settings.levelTimesS[bin.level - 1] ?? 0
    stops.push({
      binCode,
      point: stopPoint(binCentre, aisles),
      levelS: stopLevelS,
      handlingS: itemNos.size * settings.handlingTimeS,
    })
    levelS += stopLevelS
  }
  if (stops.length === 0) {
    writeLog(
      'WARN',
      `planOrderRoute: Order ${orderId} has no valid picking stops. ${unknownBinCodes.length} unknown bin(s) found.`,
    )
    const pickTime = {
      binCount: 0,
      driveS: 0,
      returnDriveS: 0,
      levelS: 0,
      handlingS: 0,
      dockS: 0,
      totalS: 0,
    }
    writeLog(
      'INFO',
      `planOrderRoute: Route calculated for order ${orderId}. ${stops.length} stops, ${unknownBinCodes.length} unknown bins and ${(pickTime.totalS * 1000).toFixed(2)}ms estimated picking time.`,
    )
    return { stops, path: [], lengthM: 0, unknownBinCodes, pickTime }
  }

  const sequence = strategy(stops)
  const graph = buildAisleGraph(aisles, [
    dockOnAisle,
    ...sequence.map((stop) => stop.point),
  ])

  const waypoints = [
    dockOnAisle,
    ...sequence.map((stop) => stop.point),
    dockOnAisle,
  ]
  const legs = waypoints
    .slice(1)
    .map((point, index) => shortestPath(graph, waypoints[index], point))
  const path = [dock, dockOnAisle, ...legs.flatMap((leg) => leg.slice(1)), dock]

  const lengthM = pathLength(path)
  const returnLengthM = pathLength([...legs.at(-1)!, dock])

  // The dock counts once per order
  const driveS = lengthM / settings.forkliftSpeedMS
  const returnDriveS = returnLengthM / settings.forkliftSpeedMS
  const handlingS = stops.reduce((sum, stop) => sum + stop.handlingS, 0)
  const dockS = settings.dockTimeS
  const pickTime = {
    binCount: stops.length,
    driveS,
    returnDriveS,
    levelS,
    handlingS,
    dockS,
    totalS: driveS + levelS + handlingS + dockS,
  }
  return { stops: sequence, path, lengthM, unknownBinCodes, pickTime }
}

// One order of a day with its route and pick time
interface OrderRoute extends Route {
  orderId: number
  orderNo: string | null
}

export function planDayRoutes(
  date: string,
  relocations: Relocations = NO_RELOCATIONS,
) {
  writeLog('INFO', `planDayRoutes: Starting route planning for ${date}.`)
  const context = loadPlanContext(relocations)
  const orders: OrderRoute[] = findOrdersOnDate(date).map((order) => ({
    orderId: order.id,
    orderNo: order.orderNo,
    ...planOrderRoute(order.id, byBinCode, context),
  }))
  const totalS = orders.reduce((sum, order) => sum + order.pickTime.totalS, 0)
  return { date, totalS, orders }
}
