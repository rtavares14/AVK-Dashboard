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
  onHover: (box: Box | null, event?: ThreeEvent<PointerEvent>) => void
  onSelect: (box: Box) => void
  onPick?: (box: Box) => void
}

// All boxes of one detail level as a single instanced mesh plus one merged outline, so ~2k locations stay at 2 draw calls.
export function Racks3D({
  boxes,
  colorOf = neutral,
  onHover,
  onSelect,
  onPick,
}: Props) {
  const ref = useRef<InstancedMesh>(null)
  const outline = useMemo(() => outlineGeometry(boxes), [boxes])
  useEffect(() => () => outline.dispose(), [outline])

  useLayoutEffect(() => {
    const mesh = ref.current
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
  }, [boxes, colorOf])

  return (
    <>
      <instancedMesh
        ref={ref}
        args={[undefined, undefined, boxes.length]}
        onPointerMove={(e) => {
          e.stopPropagation()
          onHover(e.instanceId === undefined ? null : boxes[e.instanceId], e)
        }}
        onPointerOut={() => onHover(null)}
        onClick={(e) => {
          e.stopPropagation()
          // A drag to pan or rotate also ends in a click; only a still click selects.
          if (e.delta > 4 || e.instanceId === undefined) return
          onSelect(boxes[e.instanceId])
          onPick?.(boxes[e.instanceId])
        }}
      >
        <boxGeometry />
        <meshLambertMaterial />
      </instancedMesh>
      <lineSegments geometry={outline}>
        <lineBasicMaterial color="#0d1430" transparent opacity={0.3} />
      </lineSegments>
    </>
  )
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
