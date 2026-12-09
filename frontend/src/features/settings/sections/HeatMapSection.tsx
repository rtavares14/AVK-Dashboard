import { FormSection } from '../../../components/FormSection.tsx'
import { NumberField } from '../../../components/NumberField.tsx'
import type { SectionProps } from '../settings.ts'

export function HeatMapSection({ settings, onChange }: SectionProps) {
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
        <div>
          <p className="text-sm font-semibold">Preview</p>
          <div className="mt-3 h-2 rounded-full bg-gradient-to-r from-slate-100 to-slate-900" />
          <div className="mt-1 flex justify-between text-xs text-slate-500">
            <span>Low</span>
            <span>High</span>
          </div>
        </div>
      </div>
    </FormSection>
  )
}
