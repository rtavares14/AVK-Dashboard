import { FormSection } from '../../../components/FormSection.tsx'
import { NumberField } from '../../../components/NumberField.tsx'
import type { SectionProps } from '../settings.ts'

export function UnknownLocationsSection({ settings, onChange }: SectionProps) {
  return (
    <FormSection
      id="unknown-locations"
      title="Unknown locations"
      description="Extra time added for each pick at a location that does not exist in the warehouse layout."
    >
      <div className="grid items-start gap-4 sm:grid-cols-3">
        <NumberField
          label="Extra drive time"
          unit="seconds / pick"
          value={settings.unknownLocationDriveTimeS}
          onChange={(value) => onChange({ unknownLocationDriveTimeS: value })}
        />

        <NumberField
          label="Extra return time"
          unit="seconds / pick"
          value={settings.unknownLocationReturnTimeS}
          onChange={(value) => onChange({ unknownLocationReturnTimeS: value })}
        />

        <NumberField
          label="Extra picking time"
          unit="seconds / pick"
          value={settings.unknownLocationPickTimeS}
          onChange={(value) => onChange({ unknownLocationPickTimeS: value })}
        />
      </div>
    </FormSection>
  )
}
