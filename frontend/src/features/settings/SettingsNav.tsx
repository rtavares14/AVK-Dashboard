import { useState } from 'react'

interface Props {
  sections: { id: string; label: string }[]
}

export function SettingsNav({ sections }: Props) {
  const [active, setActive] = useState(sections[0]?.id)

  return (
    <nav
      aria-label="Sections"
      className="border-b border-slate-200 bg-white p-6 lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0"
    >
      <h2 className="text-lg font-semibold text-slate-900">Sections</h2>
      <ul className="mt-3 space-y-1">
        {sections.map(({ id, label }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => {
                setActive(id)
                // Not an anchor link: the URL hash picks the page
                document
                  .getElementById(id)
                  ?.scrollIntoView({ behavior: 'smooth' })
              }}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium ${
                active === id
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
