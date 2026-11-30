import XLSX from "xlsx";

export interface ParsedExcelFile {
    fileName: string;
    sheetName: string;
    recordCount: number;
    data: Record<string, unknown>[];
}

export function parseExcelFile(
    buffer: Buffer,
    fileName: string
): ParsedExcelFile {
    const workbook = XLSX.read(buffer, {
        type: "buffer",
        cellDates: true
    });

    const sheetName = workbook.SheetNames[0];

    if (!sheetName) {
        throw new Error(`No worksheets found in ${fileName}`);
    }

    const worksheet = workbook.Sheets[sheetName];

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>( // Use utils sheet to json to easily convert XSLX files to JSON.
        worksheet,
        {
            defval: null,
            raw: true
        }
    );

    return {
        fileName,
        sheetName,
        recordCount: rows.length,
        data: rows
    };
}
