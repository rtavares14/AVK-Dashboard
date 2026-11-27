import { Router } from "express";
import multer from "multer";
import { importWarehouseFiles } from "../controller/importController.ts";

export const importRoutes = Router();

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 20 * 1024 * 1024,
        files: 2
    },
});

importRoutes.post(
    "/warehouse",
    upload.fields([
        { name: "layout", maxCount: 1 },
        { name: "inventory", maxCount: 1 }
    ]),
    importWarehouseFiles
);