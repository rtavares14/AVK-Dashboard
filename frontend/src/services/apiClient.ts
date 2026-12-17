const API_BASE_URL = `${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/api`

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

// The shape every backend error response uses
interface ErrorBody {
  message?: string
  issues?: { path: string; message: string }[]
}

// Throws an ApiError on non-2xx, with the server's message and issues as the error message
export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, init)
  const body: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    // TODO: Add zod library for type checking later
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const errorBody = (body ?? {}) as ErrorBody
    const message = errorBody.message
    const issues = errorBody.issues ?? []

    throw new ApiError(
      response.status,
      [
        message ?? `Request to ${path} failed with status ${response.status}`,
        ...issues.map((issue) => `${issue.path}: ${issue.message}`),
      ].join('\n'),
    )
  }
  // The backend is trusted to send T, the shape is not checked at runtime
  // TODO: Change this to require parsing the response, when backend response shapes are more consistent
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return body as T
}

export function apiGet<T>(path: string): Promise<T> {
  return apiRequest<T>(path)
}

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function apiPut<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function apiPatch<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function apiDelete<T>(path: string): Promise<T> {
  return apiRequest<T>(path, { method: 'DELETE' })
}
