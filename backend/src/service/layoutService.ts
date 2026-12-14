import { parse, type ParseError } from 'jsonc-parser'
import {
  findCurrentLayout,
  saveCurrentLayout,
  type LayoutRecords,
  type StoredLayout,
} from '../datalayer/layoutStore.ts'
import {
  warehouseLayoutSchema,
  type RackLayout,
  type WarehouseLayout,
} from '../model/warehouseLayout.ts'
import type { ImportIssue } from '../model/importIssue.ts'
import { validateLayout, type ValidationResult } from './layoutValidator.ts'
import { writeLog } from '../middleware/requestLogger.ts'

type StoredRack = StoredLayout['racks'][number]
type StoredBin = StoredLayout['bins'][number]

// Some Windows editors put this invisible character at the start of a file
const BYTE_ORDER_MARK = /^\uFEFF/

// One pallet position takes 0.9 m along a rack
const POSITION_LENGTH_M = 0.9

// JSON.parse does not always say where the mistake is, jsonc-parser does
function findErrorLine(text: string) {
  const errors: ParseError[] = []
  parse(text, errors, { disallowComments: true, allowTrailingComma: false })
  const errorOffset = errors[0]?.offset ?? text.length
  return text.slice(0, errorOffset).split('\n').length
}

export function parseLayoutText(
  content: string,
): { ok: true; value: unknown } | { ok: false; issues: ImportIssue[] } {
  const text = content.replace(BYTE_ORDER_MARK, '')
  writeLog('INFO', 'parseLayoutText: Successfully parsed layout JSON.')
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch (error: unknown) {
    const line = findErrorLine(text)

    writeLog(
      'WARN',
      `parseLayoutText: Invalid JSON at line ${line}: ${error instanceof Error ? error.message : String(error)}`,
    )

    const issue = {
      path: `line ${line}`,
      message: `is not valid JSON: ${String(error)}`,
    }
    return { ok: false, issues: [issue] }
  }
}

function defaultPositionCount(rackDepth: number) {
  return Math.max(1, Math.round(rackDepth / POSITION_LENGTH_M))
}

function listBins(rack: RackLayout) {
  const positionCount = rack.positions ?? defaultPositionCount(rack.depth)
  const rackBins = []

  for (let position = 1; position <= positionCount; position++) {
    for (let level = 1; level <= rack.levels; level++) {
      rackBins.push({ position, level })
    }
  }
  return rackBins
}

function toLayoutRecords(
  layout: WarehouseLayout,
  fileName: string | null,
): LayoutRecords {
  const racksWithCodes = layout.rows.flatMap((row) =>
    row.racks.map((rack) => ({
      rack,
      rowCode: row.id,
      rackCode: `${row.id}-${rack.bay}`,
    })),
  )

  return {
    warehouseCode: layout.warehouse,
    layout: {
      name: layout.name,
      fileName,
      importedAt: new Date(),
      outline: layout.outline,
      dockXM: layout.unloading.x,
      dockYM: layout.unloading.z,
    },
    aisles: layout.aisles.map((aisle) => {
      const [[x1, y1], [x2, y2]] = aisle.path
      return { code: aisle.id, x1M: x1, y1M: y1, x2M: x2, y2M: y2 }
    }),
    rows: layout.rows.map((row) => ({ code: row.id })),
    racks: racksWithCodes.map(({ rack, rowCode, rackCode }) => ({
      code: rackCode,
      rowCode,
      xM: rack.x,
      yM: rack.z,
      widthM: rack.width,
      lengthM: rack.depth,
    })),
    bins: racksWithCodes.flatMap(({ rack, rackCode }) =>
      listBins(rack).map(({ position, level }) => ({
        code: `${rackCode}-${position}-${level}`,
        rackCode,
        position,
        level,
      })),
    ),
  }
}

// Levels and positions are not stored, so they come from the bins
function toRackLayout(rack: StoredRack, rackBins: StoredBin[]) {
  const levelCount = Math.max(...rackBins.map((bin) => bin.level))
  const positionCount = Math.max(...rackBins.map((bin) => bin.position))

  const hasDefaultPositions =
    positionCount === defaultPositionCount(rack.lengthM)

  return {
    bay: rack.code.slice(rack.rowCode.length + 1),
    x: rack.xM,
    z: rack.yM,
    width: rack.widthM,
    depth: rack.lengthM,
    levels: levelCount,
    ...(!hasDefaultPositions && { positions: positionCount }),
  }
}

// Parsed with the file schema, so it has the same shape as an imported file
function toWarehouseLayout(stored: StoredLayout): WarehouseLayout {
  return warehouseLayoutSchema.parse({
    warehouse: stored.warehouse?.locationCode,
    name: stored.layout.name,
    outline: stored.layout.outline,
    unloading: { x: stored.layout.dockXM, z: stored.layout.dockYM },
    aisles: stored.aisles.map((aisle) => ({
      id: aisle.code,
      path: [
        [aisle.x1M, aisle.y1M],
        [aisle.x2M, aisle.y2M],
      ],
    })),
    rows: stored.rows.map((row) => ({
      id: row.code,
      racks: stored.racks
        .filter((rack) => rack.rowCode === row.code)
        .map((rack) =>
          toRackLayout(
            rack,
            stored.bins.filter((bin) => bin.rackCode === rack.code),
          ),
        ),
    })),
  })
}

// Nothing is saved unless the whole file is valid
export function importLayoutFile(
  content: string,
  fileName: string | null,
): ValidationResult {
  writeLog(
    'INFO',
    `importLayoutFile: Starting warehouse layout import${fileName ? ` for ${fileName}` : '.'}`,
  )

  try {
    const parsed = parseLayoutText(content)

    if (!parsed.ok) {
      writeLog(
        'WARN',
        `importLayoutFile: Layout import failed during JSON parsing. ${parsed.issues.length} issue(s) found.`,
      )
      return parsed
    }

    const result = validateLayout(parsed.value)

    if (!result.ok) {
      writeLog(
        'WARN',
        `importLayoutFile: Layout validation failed. ${JSON.stringify(result)}`,
      )
      return result
    }

    const records = toLayoutRecords(result.layout, fileName)
    saveCurrentLayout(records)

    const rackCount = result.layout.rows.reduce(
      (total, row) => total + row.racks.length,
      0,
    )

    writeLog(
      'INFO',
      `importLayoutFile: Successfully imported layout "${result.layout.name}". ${result.layout.rows.length} rows and ${rackCount} racks processed.`,
    )

    return result
  } catch (error: unknown) {
    writeLog(
      'WARN',
      `importLayoutFile: Layout import failed: ${error instanceof Error ? error.message : String(error)}`,
    )
    throw error
  }
}

export function getCurrentLayout() {
  try {
    const stored = findCurrentLayout()

    if (!stored) {
      writeLog('INFO', 'getCurrentLayout: No stored warehouse layout found.')
      return undefined
    }

    const layout = toWarehouseLayout(stored)
    writeLog(
      'INFO',
      `getCurrentLayout: Successfully retrieved warehouse layout "${layout.name}".`,
    )
    return layout
  } catch (error: unknown) {
    writeLog(
      'WARN',
      `getCurrentLayout: Failed to retrieve warehouse layout: ${error instanceof Error ? error.message : String(error)}`,
    )
    throw error
  }
}
