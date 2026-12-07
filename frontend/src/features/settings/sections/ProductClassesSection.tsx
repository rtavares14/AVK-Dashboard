import { ColourField } from '../../../components/ColourField.tsx'
import { FormSection } from '../../../components/FormSection.tsx'
import type { SectionProps } from '../settings.ts'

type ColourKey =
  'colourA' | 'colourB' | 'colourC' | 'colourEmpty' | 'colourMixed'

const COLOURS: { key: ColourKey; label: string; hint: string }[] = [
  { key: 'colourA', label: 'Product A', hint: 'Most picked' },
  { key: 'colourB', label: 'Product B', hint: 'Regularly picked' },
  { key: 'colourC', label: 'Product C', hint: 'Rarely picked' },
  { key: 'colourEmpty', label: 'Empty bin', hint: 'Empty bin location' },
  {
    key: 'colourMixed',
    label: 'Mixed bin',
    hint: 'More than one class in the bin',
  },
]

export function ProductClassesSection({ settings, onChange }: SectionProps) {
  return (
    <FormSection
      id="product-classes"
      title="Product classes"
      description="Colours used for A, B and C on the 3D map, the top-down view and all legends. Pick colours that are easy to tell apart."
    >
      <div className="grid gap-3 xl:grid-cols-2">
        {COLOURS.map(({ key, label, hint }) => (
          <ColourField
            key={key}
            label={label}
            hint={hint}
            value={settings[key]}
            onChange={(value) => onChange({ [key]: value })}
          />
        ))}
      </div>
    </FormSection>
  )
}
