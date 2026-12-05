import { useMemo } from 'react'
import { Shape, Vector2 } from 'three'
import type { Warehouse } from './floorPlan.ts'

export function Floor({
  warehouse,
  showDock,
}: {
  warehouse: Warehouse
  showDock: boolean
}) {
  const { outline, unloading } = warehouse
  const shape = useMemo(
    () => new Shape(outline.map(([x, z]) => new Vector2(x, -z))),
    [outline],
  )

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <shapeGeometry args={[shape]} />
        <meshLambertMaterial color="#e6e9f0" />
      </mesh>
      {/* Loading dock, stretched along the front wall */}
      {showDock && (
        <mesh position={[unloading.x, 0.02, unloading.z]}>
          <boxGeometry args={[9, 0.04, 3]} />
          <meshLambertMaterial color="#f2b8c6" />
        </mesh>
      )}
    </>
  )
}
