const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'

// Throws on non-2xx with the status and parsed body attached to the error
export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, init)
  const body: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    throw Object.assign(
      new Error(`Request to ${path} failed with status ${response.status}`),
      { status: response.status, body },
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

export function apiDelete<T>(path: string): Promise<T> {
  return apiRequest<T>(path, { method: 'DELETE' })
}
