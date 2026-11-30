
import { getDatabase } from "../datalayer/database.ts";

interface WarehouseOverview {
  warehouse: string;
  racks: number;
  bins: number;
  items: number;
}

export function getWarehouseOverview(): Promise<WarehouseOverview> {
  const db = getDatabase();

  return new Promise((resolve, reject) => {
    db.get(
        `
          SELECT
              (SELECT COUNT(*) FROM Rack) AS racks,
              (SELECT COUNT(*) FROM Bin) AS bins,
              (SELECT COUNT(*) FROM Item) AS items
        `,
        [],
        (error, row: WarehouseOverview | undefined) => {
          if (error) {
            reject(error);
            return;
          }
          // Return the amount of racks, bins and items from the XSLX-files.
          resolve({
            warehouse: "AVK Warehouse",
            racks: row?.racks ?? 0,
            bins: row?.bins ?? 0,
            items: row?.items ?? 0,
          });
        }
    );
  });
}
