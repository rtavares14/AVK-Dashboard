import type { LayoutFile } from '../scene/floorPlan.ts'
import { API_BASE_URL } from './apiClient.ts'

// Returns null when no layout has been imported yet
export async function getLayout(): Promise<LayoutFile | null> {
  const response = await fetch(`${API_BASE_URL}/layouts`)
  if (response.status === 404) return null
  if (!response.ok) {
    throw new Error(`Request to /layouts failed with status ${response.status}`)
  }
  return (await response.json()) as LayoutFile
}

interface ImportFailure {
  message?: string
  issues?: { path: string; message: string }[]
}

export async function importLayout(file: File): Promise<void> {
  // The backend expects the file as plain text
  const response = await fetch(
    `${API_BASE_URL}/layouts?filename=${encodeURIComponent(file.name)}`,
    { method: 'POST', body: await file.text() },
  )
  const body: unknown = await response.json().catch(() => ({}))
  if (!response.ok) {
    const { message, issues = [] } = body as ImportFailure
    throw new Error(
      [
        message ?? `Import failed with status ${response.status}`,
        ...issues.map((issue) => `${issue.path}: ${issue.message}`),
      ].join('\n'),
    )
  }
}
