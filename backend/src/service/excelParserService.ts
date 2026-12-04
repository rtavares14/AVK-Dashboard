import { read, utils } from 'xlsx'

export interface ParsedExcelFile {
  fileName: string
  sheetName: string
  recordCount: number
  data: Record<string, unknown>[]
}

// Method to parse XSLX-files (from Excel) into the buffer.
export function parseExcelFile(
  buffer: Buffer,
  fileName: string,
): ParsedExcelFile {
  const workbook = read(buffer, {
    type: 'buffer',
    cellDates: true,
  })

  const sheetName = workbook.SheetNames[0]

  if (!sheetName) {
    throw new Error(`No worksheets found in ${fileName}`)
  }

  const worksheet = workbook.Sheets[sheetName]

  const rows = utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    // Use utils sheet_to_json to easily convert XSLX files to JSON.
    defval: null,
    raw: true,
  })

  return {
    fileName,
    sheetName,
    recordCount: rows.length,
    data: rows,
  }
}
