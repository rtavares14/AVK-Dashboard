import type { Request, Response } from "express";
import { getWarehouseData } from "../service/OrderService.ts";

export function getWarehouseDataController(
    req: Request,
    res: Response
) {
    try {
        const data = getWarehouseData();

        return res.status(200).json({
            success: true,
            message: "Warehouse data retrieved successfully.",
            data
        });
    } catch (error) {
        console.error("Warehouse data retrieval error:", error);

        return res.status(500).json({
            success: false,
            message: error instanceof Error
                ? error.message
                : "Failed to retrieve warehouse data."
        });
    }
}
