import type { ReactNode } from 'react'

interface Props {
    title: string
    description?: string
    className?: string
    children?: ReactNode
}

export function Panel({ title, description, className = '', children }: Props) {
    return (
        <section
            className={`flex min-h-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}
        >
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {description && (
                <p className="mt-1 text-sm text-slate-500">{description}</p>
            )}
            {children}
        </section>
    )
}
