// Schema of the warehouse layout file
import { z } from 'zod'

const nonEmptyText = z.string().regex(/\S/, 'must not be empty')
const coordinate = z.tuple([z.number(), z.number()])

function reportDuplicates(
  ids: string[],
  fieldName: string,
  context: z.RefinementCtx,
) {
  ids.forEach((id, index) => {
    if (ids.indexOf(id) !== index) {
      context.addIssue({
        code: 'custom',
        path: [index],
        message: `this ${fieldName} is used twice`,
      })
    }
  })
}

// Strict objects reject unknown fields, so a typo in the file is reported
const rackSchema = z.strictObject({
  bay: nonEmptyText,
  x: z.number(),
  z: z.number(),
  width: z.number().positive(),
  depth: z.number().positive(),
  levels: z.int().positive(),
  positions: z.int().positive().optional(),
})

const rowSchema = z.strictObject({
  id: nonEmptyText,
  racks: z
    .array(rackSchema)
    .min(1)
    .superRefine((racks, context) =>
      reportDuplicates(
        racks.map((rack) => rack.bay),
        'bay',
        context,
      ),
    ),
})

const aisleSchema = z.strictObject({
  id: nonEmptyText,
  path: z.tuple([coordinate, coordinate]),
})

export const warehouseLayoutSchema = z.strictObject({
  warehouse: nonEmptyText,
  name: nonEmptyText,
  outline: z.array(coordinate).min(3),
  unloading: z.strictObject({ x: z.number(), z: z.number() }),
  aisles: z
    .array(aisleSchema)
    .min(1)
    .superRefine((aisles, context) =>
      reportDuplicates(
        aisles.map((aisle) => aisle.id),
        'id',
        context,
      ),
    ),
  rows: z
    .array(rowSchema)
    .min(1)
    .superRefine((rows, context) =>
      reportDuplicates(
        rows.map((row) => row.id),
        'id',
        context,
      ),
    ),
})

export type WarehouseLayout = z.infer<typeof warehouseLayoutSchema>
export type RackLayout = WarehouseLayout['rows'][number]['racks'][number]
