import type { ReactNode } from 'react'
import { PRIMARY } from '../../components/styles.ts'

export type View = '3d' | '2d' | 'heatmap'

// Lucide-style outline icons, drawn here so the app loads nothing external
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

const VIEWS: {
  value: View
  label: string
  icon: ReactNode
  disabled?: boolean
}[] = [
  {
    value: '3d',
    label: '3D',
    icon: (
      <Icon>
        <path d="M12 2 2 7l10 5 10-5-10-5Z" />
        <path d="m2 17 10 5 10-5" />
        <path d="m2 12 10 5 10-5" />
      </Icon>
    ),
  },
  {
    value: '2d',
    label: '2D',
    // There is no 2D view yet
    disabled: true,
    icon: (
      <Icon>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
      </Icon>
    ),
  },
  {
    value: 'heatmap',
    label: 'Heatmap',
    icon: (
      <Icon>
        <path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4" />
      </Icon>
    ),
  },
]

// Chooses how the warehouse is shown: 3D, from above, or with traffic on it
export function ViewSwitch({
  value,
  onChange,
}: {
  value: View
  onChange: (view: View) => void
}) {
  return (
    <fieldset className="flex w-fit overflow-hidden rounded-lg border border-slate-300 bg-white">
      <legend className="sr-only">View</legend>
      {VIEWS.map(({ value: view, label, icon, disabled }) => (
        <button
          key={view}
          type="button"
          aria-pressed={value === view}
          disabled={disabled}
          onClick={() => onChange(view)}
          className={`flex h-10 items-center gap-2 border-r border-slate-300 px-4 text-sm font-semibold transition-colors last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed ${
            value === view
              ? PRIMARY
              : 'text-slate-900 enabled:hover:bg-slate-50'
          }`}
        >
          {icon}
          {label}
        </button>
      ))}
    </fieldset>
  )
}
