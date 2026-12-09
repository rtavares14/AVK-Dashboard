import type { ReactNode } from 'react'

interface Props {
  id: string
  title: string
  description: string
  children: ReactNode
}

// Title and description on the left, the fields on the right.
export function FormSection({ id, title, description, children }: Props) {
  return (
    <section
      id={id}
      className="grid scroll-mt-4 gap-4 border-b border-slate-200 py-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-8"
    >
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      <div>{children}</div>
    </section>
  )
}
