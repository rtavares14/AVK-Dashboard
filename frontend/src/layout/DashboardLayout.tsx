import { DashboardHeader } from './DashboardHeader.tsx'
import { Sidebar } from './Sidebar.tsx'
import { WarehouseOverview } from '../features/WarehouseOverview.tsx'

export function DashboardLayout() {
  return (
    <div>
      <DashboardHeader />
      <Sidebar />
      <WarehouseOverview />
    </div>
  )
}
