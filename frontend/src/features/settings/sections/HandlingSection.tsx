import { FormSection } from '../../../components/FormSection.tsx'
import { NumberField } from '../../../components/NumberField.tsx'
import type { SectionProps } from '../settings.ts'

export function HandlingSection({ settings, onChange }: SectionProps) {
  return (
    <FormSection
      id="handling"
      title="Handling & loading dock"
      description="Time spent at the bin and at the loading dock. Includes pallet rules for special customers."
    >
      <div className="grid items-start gap-4 sm:grid-cols-3">
        <NumberField
          label="Pick time per item *"
          unit="s"
          hint="Taking the item from the bin"
          value={settings.handlingTimeS}
          onChange={(value) => onChange({ handlingTimeS: value })}
        />
        <NumberField
          label="Extra pallet *"
          unit="s"
          hint="Per extra pallet when a customer wants one pallet per item"
          value={settings.palletTimeS}
          onChange={(value) => onChange({ palletTimeS: value })}
        />
        <NumberField
          label="Loading dock per order *"
          unit="s"
          hint="Dropping off and wrapping"
          value={settings.dockTimeS}
          onChange={(value) => onChange({ dockTimeS: value })}
        />
      </div>
    </FormSection>
  )
}
