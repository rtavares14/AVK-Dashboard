import type { Request, Response } from 'express'
import { importItemsFile } from '../service/itemService.ts'
import { sendImportFailure, uploadedFileName } from './importResponse.ts'

export function importItems(req: Request, res: Response) {
  const fileLabel = uploadedFileName(req) ?? 'the uploaded items file'

  // The body is only a Buffer when the file was sent as raw bytes
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    res.status(400).json({
      message: `Import of ${fileLabel} failed: send the Excel file as the request body.`,
      issues: [],
    })
    return
  }

  const result = importItemsFile(req.body)
  if (!result.ok) {
    sendImportFailure(res, fileLabel, result.issues, 'The items are unchanged.')
    return
  }
  res.status(201).json({ itemCount: result.itemCount })
}
