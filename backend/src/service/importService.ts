import path from "node:path";
import { parseExcelFile } from "./excelParserService.ts";
import type { ParsedExcelFile } from "./excelParserService.ts";

export function readExcelFiles(
    directory: string,
    fileNames: string[]
): ParsedExcelFile[] {
    return fileNames.map((fileName) => {
        const filePath = path.resolve(directory, fileName);

        return parseExcelFile(filePath);
    });
}
