import type { Request, Response } from 'express'
import {
  findSettings,
  resetSettings,
  saveSettings,
} from '../datalayer/settingsStore.ts'
import { settingsSchema } from '../model/settings.ts'

export function getSettings(_req: Request, res: Response) {
  res.json(findSettings())
}

export function updateSettings(req: Request, res: Response) {
  const result = settingsSchema.safeParse(req.body)
  if (!result.success) {
    res.status(400).json({
      message: 'The settings were not saved.',
      issues: result.error.issues.flatMap((issue) =>
        // Zod reports all unknown fields as one issue without a path
        issue.code === 'unrecognized_keys'
          ? issue.keys.map((key) => ({
              path: key,
              message: 'is not a known field',
            }))
          : [{ path: issue.path.join('.'), message: issue.message }],
      ),
    })
    return
  }
  res.json(saveSettings(result.data))
}

export function resetToDefaults(_req: Request, res: Response) {
  res.json(resetSettings())
}
