
import { Router } from "express";
import { getWarehouseDataController } from "../controller/importController.ts";

export const importRoutes = Router();

importRoutes.get("/", getWarehouseDataController);