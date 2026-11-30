import XLSX from "xlsx";

export interface ParsedExcelFile {
    fileName: string;
    sheetName: string;
    recordCount: number;
    data: Record<string, unknown>[];
}

export function parseExcelFile(filePath: string): ParsedExcelFile {
    const workbook = XLSX.readFile(filePath, { cellDates: true });

    const sheetName = workbook.SheetNames[0];

    if (!sheetName) {
        throw new Error(`No worksheets found in ${filePath}`);
    }

    const worksheet = workbook.Sheets[sheetName];

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        worksheet,
        {
            defval: null,
            raw: true
        }
    );

    return {
        fileName: filePath,
        sheetName,
        recordCount: rows.length,
        data: rows
    };
}