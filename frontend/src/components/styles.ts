// Shared Tailwind classes, so buttons and inputs look the same everywhere.
export const BUTTON =
  'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50'
export const BUTTON_PRIMARY = `${BUTTON} bg-blue-900 text-white`
export const BUTTON_OUTLINE = `${BUTTON} border border-slate-300 bg-white text-slate-900 hover:bg-slate-50`
export const INPUT =
  'h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-2 focus:outline-blue-600'
