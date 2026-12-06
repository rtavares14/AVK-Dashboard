import type { Request, Response } from 'express'
import { latestStock } from '../datalayer/stockStore.ts'
import { binTypes, importBinsFile } from '../service/binService.ts'
import { sendImportFailure, uploadedFileName } from './importResponse.ts'

export function importBins(req: Request, res: Response) {
  const fileLabel = uploadedFileName(req) ?? 'the uploaded bins file'

  // The body is only a Buffer when the file was sent as raw bytes
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    res.status(400).json({
      message: `Import of ${fileLabel} failed: send the Excel file as the request body.`,
      issues: [],
    })
    return
  }

  const result = importBinsFile(req.body)
  if (!result.ok) {
    sendImportFailure(res, fileLabel, result.issues, 'The stock is unchanged.')
    return
  }
  res.status(201).json({
    stockCount: result.stockCount,
    snapshotDate: result.snapshotDate,
    skipped: result.skipped,
  })
}

export function getBinStock(_req: Request, res: Response) {
  res.json(latestStock())
}

export function getBinTypes(_req: Request, res: Response) {
  res.json(binTypes())
}
