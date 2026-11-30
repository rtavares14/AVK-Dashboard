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

const NEUTRAL = '#b9c2d3'
const neutral = () => NEUTRAL

interface Props {
  boxes: Box[]
  /** Colour per location ID. Defaults to neutral; the stock API plugs in here later. */
  colorOf?: (id: string) => ColorRepresentation
  onHover?: (box: Box | null, event?: ThreeEvent<PointerEvent>) => void
  /** Below 1 draws the boxes see-through, for context around a filter. */
  opacity?: number
}

// All boxes of one detail level as a single instanced mesh plus one merged outline, so ~2k locations stay at 2 draw calls.
export function Racks3D({
  boxes,
  colorOf = neutral,
  onHover,
  opacity = 1,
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
        onPointerMove={
          onHover &&
          ((e) => {
            e.stopPropagation()
            onHover(e.instanceId === undefined ? null : boxes[e.instanceId], e)
          })
        }
        onPointerOut={onHover && (() => onHover(null))}
      >
        <boxGeometry />
        <meshLambertMaterial
          transparent={opacity < 1}
          opacity={opacity}
          // See-through boxes must not hide the solid ones behind them.
          depthWrite={opacity === 1}
        />
      </instancedMesh>
      <lineSegments geometry={outline}>
        <lineBasicMaterial
          color="#0d1430"
          transparent
          opacity={0.3 * opacity}
        />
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
