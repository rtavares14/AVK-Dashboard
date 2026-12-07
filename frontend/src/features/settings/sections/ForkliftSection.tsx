import { FormSection } from '../../../components/FormSection.tsx'
import { NumberField } from '../../../components/NumberField.tsx'
import type { SectionProps } from '../settings.ts'

export function ForkliftSection({ settings, onChange }: SectionProps) {
  const speed = settings.forkliftSpeedMS
  return (
    <FormSection
      id="forklift"
      title="Forklift"
      description="Used to turn travel distance into driving time."
    >
      <div className="grid items-start gap-4 sm:grid-cols-3">
        <NumberField
          label="Driving speed *"
          unit="m/s"
          hint="Average speed through the aisles"
          value={speed}
          onChange={(value) => onChange({ forkliftSpeedMS: value })}
        />
        {speed > 0 && (
          <p className="justify-self-start rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600 sm:col-span-2 sm:mt-7">
            = {(1 / speed).toFixed(2)} s per metre (calculated)
          </p>
        )}
      </div>
    </FormSection>
  )
}
