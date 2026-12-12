import { FormSection } from '../../../components/FormSection.tsx'
import { NumberField } from '../../../components/NumberField.tsx'
import { HeatLegend } from '../../heatmap/HeatLegend.tsx'
import type { SectionProps } from '../settings.ts'

export function HeatMapSection({ settings, onChange }: SectionProps) {
  const levels = {
    mediumFrom: settings.heatmapMediumFrom,
    highFrom: settings.heatmapHighFrom,
  }
  // The values the backend accepts; an empty field is NaN
  const canPreview =
    levels.mediumFrom >= 0 && levels.highFrom > levels.mediumFrom

  return (
    <FormSection
      id="heat-map"
      title="Heat map"
      description="When an area counts as low, medium or high traffic on the heat map."
    >
      <div className="grid items-start gap-4 sm:grid-cols-3">
        <NumberField
          label="Medium traffic from"
          unit="visits / day"
          value={settings.heatmapMediumFrom}
          onChange={(value) => onChange({ heatmapMediumFrom: value })}
        />
        <NumberField
          label="High traffic from"
          unit="visits / day"
          value={settings.heatmapHighFrom}
          onChange={(value) => onChange({ heatmapHighFrom: value })}
        />
        <div className="sm:col-span-3">
          <p className="text-sm font-semibold">Preview</p>
          <div className="mt-3 text-xs text-slate-600">
            {canPreview ? (
              <HeatLegend levels={levels} />
            ) : (
              'Fill in both values, with high traffic above medium traffic.'
            )}
          </div>
        </div>
      </div>
    </FormSection>
  )
}
