const API_BASE_URL = `${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/api`

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

// The shape every backend error response uses.
interface ErrorBody {
  message?: string
  issues?: { path: string; message: string }[]
}

function normalizeNetworkError(error: unknown): string {
  if (error instanceof TypeError) {
    return 'Unable to connect to the server. The request failed. Please check your connection.'
  }

  if (error instanceof Error) {
    if (/failed to fetch|network error|load failed/i.test(error.message)) {
      return 'Unable to connect to the server. The request failed. Please check your connection.'
    }

    return error.message
  }

  return String(error)
}

export function errorText(error: unknown): string {
  return normalizeNetworkError(error)
}

// Throws an ApiError on non-2xx responses, with the server's message and issues.
export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, init)
  } catch (error) {
    throw new ApiError(0, normalizeNetworkError(error))
  }

  const responseText = await response.text()
  let body: unknown

  if (responseText.trim()) {
    try {
      body = JSON.parse(responseText)
    } catch {
      if (response.ok) {
        throw new ApiError(
          response.status,
          'Failed to load response: invalid JSON.',
        )
      }
    }
  }

  if (!response.ok) {
    // TODO: Add Zod for runtime response validation.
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

  // The backend is trusted to send T; the shape is not checked at runtime.
  // TODO: Require parsing the response once backend response shapes are consistent.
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