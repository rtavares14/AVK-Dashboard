import type { Request, Response } from 'express'
import { getCurrentLayout, importLayoutFile } from '../service/layoutService.ts'
import { sendImportFailure, uploadedFileName } from './importResponse.ts'

export function importLayout(req: Request, res: Response) {
  const fileName = uploadedFileName(req)
  const fileLabel = fileName ?? 'the uploaded layout file'

  // The body is only a string when the file was sent as plain text
  if (typeof req.body !== 'string' || req.body.trim() === '') {
    res.status(400).json({
      message: `Import of ${fileLabel} failed: send the file as plain text.`,
      issues: [],
    })
    return
  }

  const result = importLayoutFile(req.body, fileName)
  if (!result.ok) {
    sendImportFailure(
      res,
      fileLabel,
      result.issues,
      'The previous layout is unchanged.',
    )
    return
  }
  res.status(201).json(result.layout)
}

export function getLayout(_req: Request, res: Response) {
  const layout = getCurrentLayout()
  if (!layout) {
    res.status(404).json({ message: 'No layout has been imported yet.' })
    return
  }
  res.json(layout)
}
