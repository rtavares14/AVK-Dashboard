import { useEffect, useEffectEvent, useState } from 'react'

// undefined while loading or without a key, null when the request failed
export function useLoad<T>(key: string | null, load: () => Promise<T>) {
  const [loaded, setLoaded] = useState<{ key: string; value: T | null }>()
  // load reads the same ids as key, so key alone decides when to reload
  const start = useEffectEvent(load)
  useEffect(() => {
    if (key === null) return undefined
    let current = true
    start().then(
      (value) => current && setLoaded({ key, value }),
      () => current && setLoaded({ key, value: null }),
    )
    return () => {
      current = false
    }
  }, [key])
  // Ignore a value still left from the key before
  return loaded?.key === key ? loaded.value : undefined
}
