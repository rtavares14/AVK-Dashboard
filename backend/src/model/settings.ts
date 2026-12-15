import { z } from 'zod'

const seconds = z.number().nonnegative()
const colour = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'must be a colour like #93c2b0')

// Strict, so a misspelt field is reported instead of silently dropped
export const settingsSchema = z
  .strictObject({
    forkliftSpeedMS: z.number().positive(),
    levelTimesS: z.array(seconds).min(1),
    handlingTimeS: seconds,
    dockTimeS: seconds,
    levelHeightM: z.number().positive(),
    colourA: colour,
    colourB: colour,
    colourC: colour,
    colourEmpty: colour,
    colourMixed: colour,
    heatmapMediumFrom: z.number().nonnegative(),
    heatmapHighFrom: z.number().nonnegative(),
    unknownLocationDriveTimeS: seconds,
    unknownLocationReturnTimeS: seconds,
    unknownLocationPickTimeS: seconds,
  })
  .refine((s) => s.heatmapHighFrom > s.heatmapMediumFrom, {
    path: ['heatmapHighFrom'],
    message: 'must be higher than medium traffic',
  })

export type SettingsInput = z.infer<typeof settingsSchema>
