import type { Request, Response } from 'express'
import type { ImportIssue } from '../model/importIssue.ts'

// The file name the frontend sends as ?filename=
export function uploadedFileName(req: Request) {
  const { filename } = req.query
  return typeof filename === 'string' && filename !== '' ? filename : null
}

// Sent when nothing was saved; `unchanged` says what was kept
export function sendImportFailure(
  res: Response,
  fileLabel: string,
  issues: ImportIssue[],
  unchanged: string,
) {
  const problems = issues.length === 1 ? 'problem' : 'problems'
  res.status(400).json({
    message: `Import of ${fileLabel} failed with ${issues.length} ${problems}. ${unchanged}`,
    issues,
  })
}
