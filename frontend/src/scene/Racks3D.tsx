import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Matrix4,
  type ColorRepresentation,
  type InstancedMesh,
} from 'three'
import type { Box } from './floorPlan.ts'

export const NEUTRAL = '#b9c2d3'
const neutral = () => NEUTRAL

interface Props {
  boxes: Box[]
  /** Colour per location ID. Defaults to neutral. */
  colorOf?: (id: string) => ColorRepresentation
  /** IDs that should remain solid while an order is selected. */
  pickedIds?: Set<string> | null
  onHover: (box: Box | null, event?: ThreeEvent<PointerEvent>) => void
  onSelect: (box: Box) => void
}

export function Racks3D({
  boxes,
  colorOf = neutral,
  pickedIds = null,
  onHover,
  onSelect,
}: Props) {
  const pickedRef = useRef<InstancedMesh>(null)
  const otherRef = useRef<InstancedMesh>(null)
  const hasPickedIds = pickedIds !== null

  const pickedBoxes = useMemo(
    () => (hasPickedIds ? boxes.filter((box) => pickedIds!.has(box.id)) : []),
    [boxes, pickedIds, hasPickedIds],
  )

  const otherBoxes = useMemo(
    () =>
      hasPickedIds ? boxes.filter((box) => !pickedIds!.has(box.id)) : boxes,
    [boxes, pickedIds, hasPickedIds],
  )

  const pickedOutline = useMemo(
    () => outlineGeometry(pickedBoxes),
    [pickedBoxes],
  )

  const otherOutline = useMemo(() => outlineGeometry(otherBoxes), [otherBoxes])

  useEffect(() => {
    return () => {
      pickedOutline.dispose()
      otherOutline.dispose()
    }
  }, [pickedOutline, otherOutline])

  // Use the layout effect to showcase bins depending on if they are selected within the order or not.
  useLayoutEffect(() => {
    updateInstances(pickedRef.current, pickedBoxes, colorOf)
    updateInstances(
      otherRef.current,
      otherBoxes,
      hasPickedIds ? neutral : colorOf,
    )
  }, [pickedBoxes, otherBoxes, colorOf, hasPickedIds])

  const handlePointerMove = (e: ThreeEvent<PointerEvent>, group: Box[]) => {
    e.stopPropagation()
    onHover(e.instanceId === undefined ? null : group[e.instanceId], e)
  }

  const handleClick = (e: ThreeEvent<MouseEvent>, group: Box[]) => {
    e.stopPropagation()

    // A drag to pan or rotate also ends in a click.
    if (e.delta > 4 || e.instanceId === undefined) return

    onSelect(group[e.instanceId])
  }

  return (
    <>
      {pickedBoxes.length > 0 && (
        <>
          <instancedMesh
            ref={pickedRef}
            args={[undefined, undefined, pickedBoxes.length]}
            onPointerMove={(e) => handlePointerMove(e, pickedBoxes)}
            onPointerOut={() => onHover(null)}
            onClick={(e) => handleClick(e, pickedBoxes)}
          >
            <boxGeometry />
            <meshLambertMaterial />
          </instancedMesh>

          <lineSegments geometry={pickedOutline}>
            <lineBasicMaterial color="#0d1430" />
          </lineSegments>
        </>
      )}

      {otherBoxes.length > 0 && (
        <>
          <instancedMesh
            ref={otherRef}
            args={[undefined, undefined, otherBoxes.length]}
            onPointerMove={(e) => handlePointerMove(e, otherBoxes)}
            onPointerOut={() => onHover(null)}
            onClick={(e) => handleClick(e, otherBoxes)}
          >
            <boxGeometry />
            {hasPickedIds ? (
              <meshLambertMaterial
                transparent
                opacity={0.12}
                depthWrite={false}
              />
            ) : (
              <meshLambertMaterial
                transparent={false}
                opacity={1}
                colorWrite={true}
                depthWrite={true}
              />
            )}
          </instancedMesh>

          {/* Hide borders of bins off the route so the route bins stand out. */}
          {!hasPickedIds && (
            <lineSegments geometry={otherOutline}>
              <lineBasicMaterial color="#475569" transparent opacity={0.45} />
            </lineSegments>
          )}
        </>
      )}
    </>
  )
}

function updateInstances(
  mesh: InstancedMesh | null,
  boxes: Box[],
  colorOf: (id: string) => ColorRepresentation,
) {
  if (!mesh) return

  const matrix = new Matrix4()
  const color = new Color()

  boxes.forEach((box, i) => {
    mesh.setMatrixAt(
      i,
      matrix.makeScale(...box.size).setPosition(...box.position),
    )
    mesh.setColorAt(i, color.set(colorOf(box.id)))
  })

  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.computeBoundingSphere()
}

const CORNER_EDGES = [
  0, 1, 1, 3, 3, 2, 2, 0, 4, 5, 5, 7, 7, 6, 6, 4, 0, 4, 1, 5, 2, 6, 3, 7,
]

function outlineGeometry(boxes: Box[]) {
  const points: number[] = []

  for (const {
    position: [x, y, z],
    size: [w, h, d],
  } of boxes) {
    for (const corner of CORNER_EDGES) {
      points.push(
        x + (corner & 1 ? w : -w) / 2,
        y + (corner & 2 ? h : -h) / 2,
        z + (corner & 4 ? d : -d) / 2,
      )
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))

  return geometry
}
