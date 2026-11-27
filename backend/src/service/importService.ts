
import * as XLSX from "xlsx";

interface WarehouseImportInput {
    files: Express.Multer.File[];
}

interface ProcessedExcelFile {
    fileName: string;
    fieldName: string;
    sheetName: string;
    recordCount: number;
    data: Record<string, unknown>[];
}

export async function processWarehouseImport(
    input: WarehouseImportInput
) {
    const processedFiles: ProcessedExcelFile[] = [];

    for (const file of input.files) {

        const workbook = XLSX.read(file.buffer, {
            type: "buffer",
            cellDates: true
        });

        const firstSheetName = workbook.SheetNames[0];

        if (!firstSheetName) {
            throw new Error(
                `No worksheets found in ${file.originalname}`
            );
        }

        const worksheet = workbook.Sheets[firstSheetName];

        const rows = XLSX.utils.sheet_to_json<
            Record<string, unknown>
        >(worksheet, {
            defval: null,
            raw: true
        });

        processedFiles.push({
            fileName: file.originalname,
            fieldName: file.fieldname,
            sheetName: firstSheetName,
            recordCount: rows.length,
            data: rows
        });
    }

    return {
        success: true,
        filesProcessed: processedFiles.length,
        files: processedFiles
    };
}
