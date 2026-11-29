import type { Request, Response } from 'express'
import { getCurrentLayout, importLayoutFile } from '../service/layoutService.ts'

export function importLayout(req: Request, res: Response) {
  const { filename } = req.query
  const fileName =
    typeof filename === 'string' && filename !== '' ? filename : null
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
    const issueCount = result.issues.length
    const problems = issueCount === 1 ? 'problem' : 'problems'
    res.status(400).json({
      message: `Import of ${fileLabel} failed with ${issueCount} ${problems}. The previous layout is unchanged.`,
      issues: result.issues,
    })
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
