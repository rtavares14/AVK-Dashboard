import { Router } from "express";
import multer from "multer";
import { getWarehouseDataController, uploadWarehouseFilesController } from "../controller/importController.ts";

export const importRoutes = Router();

const upload = multer({ // Define how files are temporarily stored in memory.
    storage: multer.memoryStorage(),
    limits: {
        files: 3,
        fileSize: 25 * 1024 * 1024
    }
});

importRoutes.get("/", getWarehouseDataController);

importRoutes.post(
    "/upload",
    upload.array("files", 3),
    uploadWarehouseFilesController
);
