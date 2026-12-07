import { FormSection } from '../../../components/FormSection.tsx'
import { NumberField } from '../../../components/NumberField.tsx'
import { INPUT } from '../../../components/styles.ts'
import type { SectionProps } from '../settings.ts'

export function RackLevelsSection({ settings, onChange }: SectionProps) {
  const { levelTimesS, levelHeightM } = settings
  const setTime = (index: number, value: number) =>
    onChange({
      levelTimesS: levelTimesS.map((time, i) => (i === index ? value : time)),
    })

  return (
    <FormSection
      id="rack-levels"
      title="Rack levels"
      description="Extra time to pick from a higher level, on top of the ground level."
    >
      <div className="grid items-start gap-4 xl:grid-cols-[14rem_minmax(0,1fr)]">
        <NumberField
          label="Height per level *"
          unit="m"
          hint="Used to show the height of each level"
          value={levelHeightM}
          onChange={(value) => onChange({ levelHeightM: value })}
        />
        <table className="w-full max-w-lg text-sm">
          <thead className="bg-slate-50 text-left">
            <tr>
              <th className="px-3 py-2 font-semibold">Level</th>
              <th className="px-3 py-2 font-semibold">Height (m)</th>
              <th className="px-3 py-2 font-semibold">Extra time (s) *</th>
            </tr>
          </thead>
          <tbody>
            {levelTimesS.map((time, i) => (
              <tr key={i} className="border-t border-slate-200">
                <td className="px-3 py-1.5">
                  {i === 0 ? 'Ground' : `Level ${i + 1}`}
                </td>
                <td className="px-3 py-1.5 text-slate-500">
                  {(i * levelHeightM || 0).toFixed(1)}
                </td>
                <td className="px-3 py-1.5">
                  <input
                    type="number"
                    min={0}
                    aria-label={`Extra time level ${i + 1}`}
                    value={Number.isNaN(time) ? '' : time}
                    onChange={(e) => setTime(i, e.target.valueAsNumber)}
                    className={`${INPUT} h-8 w-full`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </FormSection>
  )
}
