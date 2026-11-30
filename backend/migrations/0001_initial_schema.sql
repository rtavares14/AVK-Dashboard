CREATE TABLE Layout (
  id integer PRIMARY KEY,
  name text UNIQUE,
  file_name text,
  imported_at datetime,
  is_current bool
);

-- Aisle = centre line of a driving aisle, named after its rows (B-C).
CREATE TABLE Aisle (
  layout_id int NOT NULL REFERENCES Layout (id),
  code text NOT NULL,
  x1_m decimal NOT NULL,
  y1_m decimal NOT NULL,
  x2_m decimal NOT NULL,
  y2_m decimal NOT NULL,
  PRIMARY KEY (layout_id, code)
);

-- Rack = one rack row (I).
CREATE TABLE Rack (
  layout_id int NOT NULL REFERENCES Layout (id),
  code text NOT NULL,
  aisle_code text,
  x_m decimal NOT NULL,
  y_m decimal NOT NULL,
  rotation_deg decimal,
  bay_length_m decimal,
  PRIMARY KEY (layout_id, code),
  FOREIGN KEY (layout_id, aisle_code) REFERENCES Aisle (layout_id, code)
);

-- Bin keeps the parts of its code I-04-3-3: bay 4, position 3, level 3.
CREATE TABLE Bin (
  layout_id int NOT NULL REFERENCES Layout (id),
  code text NOT NULL,
  rack_code text NOT NULL,
  bay int,
  position int,
  level int,
  PRIMARY KEY (layout_id, code),
  FOREIGN KEY (layout_id, rack_code) REFERENCES Rack (layout_id, code)
);

CREATE TABLE Item (
  item_no text NOT NULL PRIMARY KEY,
  description text
);

CREATE TABLE Stock (
  bin_code text NOT NULL,
  item_no text NOT NULL REFERENCES Item (item_no),
  quantity decimal,
  PRIMARY KEY (bin_code, item_no)
);

CREATE TABLE "Order" (
  id integer PRIMARY KEY,
  order_no text,
  pick_date date,
  customer_no text
);

-- No seq: the pick sequence is calculated per scenario (FAVK-008).
-- entry_no is the Entry No. from AVK's export, not the pick order.
CREATE TABLE OrderLine (
  id integer PRIMARY KEY,
  order_id int NOT NULL REFERENCES "Order" (id),
  entry_no bigint UNIQUE,
  item_no text NOT NULL REFERENCES Item (item_no),
  bin_code text,
  quantity decimal
);

CREATE TABLE Scenario (
  id integer PRIMARY KEY,
  layout_id int NOT NULL REFERENCES Layout (id),
  name text UNIQUE,
  is_baseline bool,
  created_at datetime
);

CREATE TABLE ScenarioMove (
  id integer PRIMARY KEY,
  scenario_id int NOT NULL REFERENCES Scenario (id),
  item_no text NOT NULL REFERENCES Item (item_no),
  from_bin_code text,
  to_bin_code text
);

CREATE TABLE Settings (
  id integer PRIMARY KEY,
  forklift_speed_m_s decimal,
  level_times_s json,
  handling_time_s decimal,
  pallet_time_s decimal,
  dock_time_s decimal,
  bay_length_m decimal,
  rack_depth_m decimal,
  level_height_m decimal,
  colour_a text,
  colour_b text,
  colour_c text,
  colour_other text,
  heatmap_medium_from decimal,
  heatmap_high_from decimal
);

CREATE TABLE Warehouse (
  id integer PRIMARY KEY,
  location_code text,
  name text
);

CREATE TABLE DataImport (
  id integer PRIMARY KEY,
  kind text,
  file_name text,
  imported_at datetime,
  rows_imported int
);
