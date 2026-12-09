import { and, asc, desc, eq, max } from 'drizzle-orm'
import { getDatabase } from './database.ts'
import { scenarios, scenarioMoves } from './schema.ts'

export const BASELINE_NAME = 'Current setup'

export function ensureBaselineScenario(layoutId: number) {
  const existing = getDatabase()
    .select()
    .from(scenarios)
    .where(
      and(eq(scenarios.layoutId, layoutId), eq(scenarios.isBaseline, true)),
    )
    .get()
  if (existing) return existing

  return getDatabase()
    .insert(scenarios)
    .values({
      layoutId,
      name: BASELINE_NAME,
      isBaseline: true,
      createdAt: new Date(),
    })
    .returning()
    .get()
}

export function listScenarios(layoutId: number) {
  return getDatabase()
    .select()
    .from(scenarios)
    .where(eq(scenarios.layoutId, layoutId))
    .orderBy(desc(scenarios.isBaseline), asc(scenarios.createdAt))
    .all()
}

export function findScenario(scenarioId: number) {
  return (
    getDatabase()
      .select()
      .from(scenarios)
      .where(eq(scenarios.id, scenarioId))
      .get() ?? null
  )
}

export function findScenarioByName(name: string) {
  return (
    getDatabase()
      .select()
      .from(scenarios)
      .where(eq(scenarios.name, name))
      .get() ?? null
  )
}

export function createScenarioRow(row: {
  layoutId: number
  name: string
  isBaseline: boolean
}) {
  return getDatabase()
    .insert(scenarios)
    .values({ ...row, createdAt: new Date() })
    .returning()
    .get()
}

export function copyMoves(fromScenarioId: number, toScenarioId: number) {
  const moves = getDatabase()
    .select({
      groupId: scenarioMoves.groupId,
      itemNo: scenarioMoves.itemNo,
      fromBinCode: scenarioMoves.fromBinCode,
      toBinCode: scenarioMoves.toBinCode,
    })
    .from(scenarioMoves)
    .where(eq(scenarioMoves.scenarioId, fromScenarioId))
    .orderBy(asc(scenarioMoves.id))
    .all()
  if (moves.length === 0) return

  getDatabase()
    .insert(scenarioMoves)
    .values(moves.map((move) => ({ ...move, scenarioId: toScenarioId })))
    .run()
}

export interface ScenarioMoveRow {
  id: number
  scenarioId: number
  groupId: number
  itemNo: string
  fromBinCode: string
  toBinCode: string
}

export function listMoves(scenarioId: number): ScenarioMoveRow[] {
  return getDatabase()
    .select()
    .from(scenarioMoves)
    .where(eq(scenarioMoves.scenarioId, scenarioId))
    .orderBy(asc(scenarioMoves.id))
    .all()
    .map((move) => ({
      ...move,
      groupId: move.groupId ?? 0,
      fromBinCode: move.fromBinCode ?? '',
      toBinCode: move.toBinCode ?? '',
    }))
}

export function appendMoves(
  scenarioId: number,
  moves: { itemNo: string; fromBinCode: string; toBinCode: string }[],
) {
  const groupId =
    (getDatabase()
      .select({ groupId: max(scenarioMoves.groupId) })
      .from(scenarioMoves)
      .where(eq(scenarioMoves.scenarioId, scenarioId))
      .get()?.groupId ?? 0) + 1

  return getDatabase()
    .insert(scenarioMoves)
    .values(moves.map((move) => ({ ...move, scenarioId, groupId })))
    .returning()
    .all()
}

export function removeLastGroup(scenarioId: number) {
  const last = getDatabase()
    .select({ groupId: scenarioMoves.groupId })
    .from(scenarioMoves)
    .where(eq(scenarioMoves.scenarioId, scenarioId))
    .orderBy(asc(scenarioMoves.id))
    .all()
    .at(-1)
  if (!last) return null

  const groupId = last.groupId ?? 0
  getDatabase()
    .delete(scenarioMoves)
    .where(
      and(
        eq(scenarioMoves.scenarioId, scenarioId),
        eq(scenarioMoves.groupId, groupId),
      ),
    )
    .run()
  return groupId
}
