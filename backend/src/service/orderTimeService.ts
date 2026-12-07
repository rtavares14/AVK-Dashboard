import { findCurrentLayout } from '../datalayer/layoutStore.ts'
import { findSettings } from '../datalayer/settingsStore.ts'
import { planOrderRoute } from './pickRouteService.ts'
import {
  buildAisleGraph,
  closestPoint,
  distance,
  shortestPath,
  type Point,
  type Segment,
} from './aisleGraph.ts'

export interface OrderTimes {
  orderId: number
  driveTimeS: number
  pickingTimeS: number
  returnTimeS: number
  totalTimeS: number
}

function pathLength(path: Point[]): number {
  let lengthM = 0

  for (let index = 1; index < path.length; index++) {
    lengthM += distance(path[index - 1], path[index])
  }

  return lengthM
}

// Define the estimate times based on planOrderRoute
export function estimateOrderTimes(orderId: number): OrderTimes {
  const route = planOrderRoute(orderId)

  if (route.stops.length === 0) {
    return {
      orderId,
      driveTimeS: 0,
      pickingTimeS: 0,
      returnTimeS: 0,
      totalTimeS: 0,
    }
  }

  const layout = findCurrentLayout()
  if (!layout) {
    // Confirm that the layout has been imported correctly.
    throw new Error('No layout has been imported yet.')
  }

  const settings = findSettings()

  if (settings.forkliftSpeedMS <= 0) {
    // Confirm that the forklifts speed is correct.
    throw new Error('Forklift speed must be greater than zero.')
  }

  const aisles: Segment[] = layout.aisles.map((aisle) => [
    { x: aisle.x1M, y: aisle.y1M },
    { x: aisle.x2M, y: aisle.y2M },
  ])

  const dock: Point = {
    x: layout.layout.dockXM,
    y: layout.layout.dockYM,
  }

  const dockOnAisle = aisles
    .map((aisle) => closestPoint(dock, aisle))
    .reduce((a, b) => (distance(dock, a) <= distance(dock, b) ? a : b))

  const graph = buildAisleGraph(aisles, [
    // Build the aisle graph based on the route of the pick.
    dockOnAisle,
    ...route.stops.map((stop) => stop.point),
  ])

  let outboundDistanceM = distance(dock, dockOnAisle)
  let previousPoint = dockOnAisle

  for (const stop of route.stops) {
    const segment = shortestPath(graph, previousPoint, stop.point)
    outboundDistanceM += pathLength(segment)
    previousPoint = stop.point
  }

  // Return all variables related to the path's time
  const returnPath = shortestPath(graph, previousPoint, dockOnAisle)
  const returnDistanceM = pathLength(returnPath) + distance(dockOnAisle, dock)
  const driveTimeS = outboundDistanceM / settings.forkliftSpeedMS
  const pickingTimeS = route.pickTime.levelS + route.pickTime.handlingS
  const returnTimeS =
    returnDistanceM / settings.forkliftSpeedMS + route.pickTime.dockS

  return {
    orderId,
    driveTimeS,
    pickingTimeS,
    returnTimeS,
    totalTimeS: driveTimeS + pickingTimeS + returnTimeS,
  }
}
