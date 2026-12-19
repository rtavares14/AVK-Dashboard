import {
  foreignKey,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  unique,
} from 'drizzle-orm/sqlite-core'

// One row (id 1) about the warehouse this installation serves.
export const warehouse = sqliteTable('Warehouse', {
  id: integer('id').primaryKey(),
  // ERP Location Code; imports from another site are rejected.
  locationCode: text('location_code').notNull(),
  name: text('name'),
})

// One rack layout, read from one layout file (FAVK-001, FAVK-019).
export const layouts = sqliteTable('Layout', {
  id: integer('id').primaryKey(),
  warehouseId: integer('warehouse_id')
    .notNull()
    .references(() => warehouse.id),
  name: text('name').notNull().unique(),
  fileName: text('file_name'),
  importedAt: integer('imported_at', { mode: 'timestamp' }),
  // True for AVK's real layout only; "Current setup" uses it.
  isCurrent: integer('is_current', { mode: 'boolean' }),
  // The corner points of the floor, as [x, y].
  outline: text('outline', { mode: 'json' })
    .$type<[number, number][]>()
    .notNull(),
  // The loading dock, where every route starts and ends (FAVK-008).
  dockXM: real('dock_x_m').notNull(),
  dockYM: real('dock_y_m').notNull(),
})

// The centre line of a driving aisle, named after its rows (B-C).
export const aisles = sqliteTable(
  'Aisle',
  {
    layoutId: integer('layout_id')
      .notNull()
      .references(() => layouts.id),
    code: text('code').notNull(),
    x1M: real('x1_m').notNull(),
    y1M: real('y1_m').notNull(),
    x2M: real('x2_m').notNull(),
    y2M: real('y2_m').notNull(),
  },
  (table) => [primaryKey({ columns: [table.layoutId, table.code] })],
)

// One rack row (I); the coordinates are per rack.
export const rows = sqliteTable(
  'Row',
  {
    layoutId: integer('layout_id')
      .notNull()
      .references(() => layouts.id),
    code: text('code').notNull(),
    // The aisle the row is picked from.
    aisleCode: text('aisle_code'),
  },
  (table) => [
    primaryKey({ columns: [table.layoutId, table.code] }),
    foreignKey({
      columns: [table.layoutId, table.aisleCode],
      foreignColumns: [aisles.layoutId, aisles.code],
    }),
  ],
)

// One rack: one section of a rack row (I-04). All racks point the same way,
// with their length along y, so there is no rotation.
export const racks = sqliteTable(
  'Rack',
  {
    layoutId: integer('layout_id')
      .notNull()
      .references(() => layouts.id),
    code: text('code').notNull(),
    rowCode: text('row_code').notNull(),
    // The corner with the smallest x and y.
    xM: real('x_m').notNull(),
    yM: real('y_m').notNull(),
    // Size along x (front to back).
    widthM: real('width_m').notNull(),
    // Size along y (along the row).
    lengthM: real('length_m').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.layoutId, table.code] }),
    foreignKey({
      columns: [table.layoutId, table.rowCode],
      foreignColumns: [rows.layoutId, rows.code],
    }),
  ],
)

// One bin location. Bin I-04-3-3 is rack I-04, position 3, level 3; level 1
export const bins = sqliteTable(
  'Bin',
  {
    layoutId: integer('layout_id')
      .notNull()
      .references(() => layouts.id),
    code: text('code').notNull(),
    rackCode: text('rack_code').notNull(),
    position: integer('position').notNull(),
    level: integer('level').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.layoutId, table.code] }),
    foreignKey({
      columns: [table.layoutId, table.rackCode],
      foreignColumns: [racks.layoutId, racks.code],
    }),
  ],
)

export const items = sqliteTable('Item', {
  itemNo: text('item_no').primaryKey(),
  description: text('description'),
  // ERP Value Class: A, B or C matter most; null when the item has no class.
  valueClass: text('value_class'),
})

// Which item was in which bin on a day; bins change daily, so each import is a
// snapshot. The latest day is the "Current setup".
export const stock = sqliteTable(
  'Stock',
  {
    // YYYY-MM-DD
    snapshotDate: text('snapshot_date').notNull(),
    binCode: text('bin_code').notNull(),
    itemNo: text('item_no')
      .notNull()
      .references(() => items.itemNo),
    quantity: real('quantity'),
  },
  (table) => [
    primaryKey({
      columns: [table.snapshotDate, table.binCode, table.itemNo],
    }),
  ],
)

// One sales order on one day; the same order number can come back on another
// day.
export const orders = sqliteTable(
  'Order',
  {
    id: integer('id').primaryKey(),
    orderNo: text('order_no'),
    // YYYY-MM-DD
    pickDate: text('pick_date'),
    customerNo: text('customer_no'),
  },
  (table) => [unique().on(table.orderNo, table.pickDate)],
)

// One bin the forklift visits for an order. The pick
// sequence is calculated per scenario
export const orderLines = sqliteTable('OrderLine', {
  id: integer('id').primaryKey(),
  orderId: integer('order_id')
    .notNull()
    .references(() => orders.id),
  // Entry No. from the ERP export, not the pick order.
  entryNo: integer('entry_no').unique(),
  itemNo: text('item_no')
    .notNull()
    .references(() => items.itemNo),
  binCode: text('bin_code'),
  quantity: real('quantity'),
})

// A named setup. "Current setup" is a row too, with is_baseline set.
export const scenarios = sqliteTable(
  'Scenario',
  {
    id: integer('id').primaryKey(),
    layoutId: integer('layout_id')
      .notNull()
      .references(() => layouts.id),
    name: text('name'),
    isBaseline: integer('is_baseline', { mode: 'boolean' }),
    createdAt: integer('created_at', { mode: 'timestamp' }),
  },
  (table) => [unique().on(table.layoutId, table.name)],
)

export const scenarioMoves = sqliteTable('ScenarioMove', {
  id: integer('id').primaryKey(),
  scenarioId: integer('scenario_id')
    .notNull()
    .references(() => scenarios.id),
  itemNo: text('item_no')
    .notNull()
    .references(() => items.itemNo),
  fromBinCode: text('from_bin_code'),
  toBinCode: text('to_bin_code'),
  groupId: integer('group_id'),
  originBinCode: text('origin_bin_code'),
})

// One row per uploaded file
export const dataImports = sqliteTable('DataImport', {
  id: integer('id').primaryKey(),
  // layout, items, bin_contents, orders or example
  kind: text('kind'),
  fileName: text('file_name'),
  importedAt: integer('imported_at', { mode: 'timestamp' }),
  rowsImported: integer('rows_imported'),
})

// One row (id 1) with everything the settings page changes. The first
// migration inserts it, so it always holds these defaults until changed.
export const settings = sqliteTable('Settings', {
  id: integer('id').primaryKey(),
  // Measured: Paktafel -> C-04-1-1 (35.5 m along the aisles) took 38 s.
  forkliftSpeedMS: real('forklift_speed_m_s').notNull().default(0.93),
  // Extra seconds per rack level; index 0 is level 1 (the ground). Levels 2-5
  // are measured at C-04-1 (38, 44, 48, 53, 65 s); levels 6-8 are guesses.
  levelTimesS: text('level_times_s', { mode: 'json' })
    .$type<number[]>()
    .notNull()
    .default([0, 6, 10, 15, 27, 27, 30, 32]),
  handlingTimeS: real('handling_time_s').notNull().default(15),
  dockTimeS: real('dock_time_s').notNull().default(45),
  levelHeightM: real('level_height_m').notNull().default(1.2),
  colourA: text('colour_a').notNull().default('#93c2b0'),
  colourB: text('colour_b').notNull().default('#e3c27d'),
  colourC: text('colour_c').notNull().default('#a99ad3'),
  colourEmpty: text('colour_empty').notNull().default('#c4c9cf'),
  colourMixed: text('colour_mixed').notNull().default('#d99d8b'),
  heatmapMediumFrom: real('heatmap_medium_from').notNull().default(5),
  heatmapHighFrom: real('heatmap_high_from').notNull().default(20),
  unknownLocationDriveTimeS: real('unknown_location_drive_time_s')
    .notNull()
    .default(180),
  unknownLocationReturnTimeS: real('unknown_location_return_time_s')
    .notNull()
    .default(180),
  unknownLocationPickTimeS: real('unknown_location_pick_time_s')
    .notNull()
    .default(60),
})
