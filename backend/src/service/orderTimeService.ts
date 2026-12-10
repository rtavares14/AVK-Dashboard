import {
  byBinCode,
  loadPlanContext,
  planOrderRoute,
  type Relocations,
} from './pickRouteService.ts'

export interface OrderTimes {
  orderId: number
  driveTimeS: number
  pickingTimeS: number
  returnTimeS: number
  totalTimeS: number
}

export function estimateOrderTimes(
  orderId: number,
  relocations?: Relocations,
): OrderTimes {
  const { pickTime } = planOrderRoute(
    orderId,
    byBinCode,
    loadPlanContext(relocations),
  )

  return {
    orderId,
    driveTimeS: pickTime.driveS - pickTime.returnDriveS,
    pickingTimeS: pickTime.levelS + pickTime.handlingS,
    returnTimeS: pickTime.returnDriveS + pickTime.dockS,
    totalTimeS: pickTime.totalS,
  }
}
