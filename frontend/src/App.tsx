import { useEffect, useState } from 'react'
import { SettingsPage } from './features/settings/SettingsPage.tsx'
import { DashboardLayout } from './layout/DashboardLayout.tsx'

// shortcut: hash routing for two pages, switch to a router if more pages come
export default function App() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const onChange = () => setHash(location.hash)
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  }, [])
  return hash === '#settings' ? <SettingsPage /> : <DashboardLayout />
}
