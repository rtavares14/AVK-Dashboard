import { and, asc, desc, eq } from 'drizzle-orm'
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
      itemNo: scenarioMoves.itemNo,
      fromBinCode: scenarioMoves.fromBinCode,
      toBinCode: scenarioMoves.toBinCode,
      swappedItemNo: scenarioMoves.swappedItemNo,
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
  itemNo: string
  fromBinCode: string
  toBinCode: string
  swappedItemNo: string | null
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
      fromBinCode: move.fromBinCode ?? '',
      toBinCode: move.toBinCode ?? '',
    }))
}

export function appendMove(move: {
  scenarioId: number
  itemNo: string
  fromBinCode: string
  toBinCode: string
  swappedItemNo: string | null
}) {
  return getDatabase().insert(scenarioMoves).values(move).returning().get()
}

export function removeLastMove(scenarioId: number) {
  const last = getDatabase()
    .select({ id: scenarioMoves.id })
    .from(scenarioMoves)
    .where(eq(scenarioMoves.scenarioId, scenarioId))
    .orderBy(asc(scenarioMoves.id))
    .all()
    .at(-1)
  if (!last) return null

  getDatabase().delete(scenarioMoves).where(eq(scenarioMoves.id, last.id)).run()
  return last
}
