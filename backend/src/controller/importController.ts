
import type { Request, Response } from "express";
import { processWarehouseImport } from "../service/importService.ts";

export async function importWarehouseFiles(
    req: Request,
    res: Response
) {
    try {
        const files = req.files as Express.Multer.File[];

        if (!files || files.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No Excel files uploaded."
            });
        }

        const result = await processWarehouseImport({
            files
        });

        return res.status(200).json({
            success: true,
            message: "Warehouse import completed.",
            data: result
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error instanceof Error
                ? error.message
                : "Import failed."
        });
    }
}
