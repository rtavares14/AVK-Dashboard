import { useCallback, useMemo, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import {
  BoxGeometry,
  EdgesGeometry,
  Shape,
  Vector2,
  type OrthographicCamera,
} from 'three'
import type { MapControls } from 'three/examples/jsm/controls/MapControls.js'
import { CameraController, resetView } from './CameraController.tsx'
import { Racks3D } from './Racks3D.tsx'
import { autoDetail, warehouse, type Box, type Detail } from './floorPlan.ts'
import {
  levelColorOf,
  levelTypeById,
  productColorOf,
  productTypeOf,
  type ProductType,
} from './productTypes.ts'

const DETAILS: { value: Detail; label: string }[] = [
  { value: 'racks', label: 'Racks' },
  { value: 'levels', label: 'Levels' },
  { value: 'bins', label: 'Bins' },
]
const UNIT_EDGES = new EdgesGeometry(new BoxGeometry())
// three.js needs WebGL2; without it the renderer throws and takes the whole page down.
const HAS_WEBGL2 = Boolean(
  document.createElement('canvas').getContext('webgl2'),
)
const TOOL =
  'grid size-10 place-items-center text-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600'

interface Hover {
  box: Box
  detail: Detail
  x: number
  y: number
}

interface Props {
  /** Show only levels and bins of this type; null shows everything. Racks have no type, so they are never filtered. */
  typeFilter: ProductType | null
}

export function WarehouseScene({ typeFilter }: Props) {
  const controlsRef = useRef<MapControls>(null)
  const [mode, setMode] = useState<Detail | 'auto'>('auto')
  const [autoStep, setAutoStep] = useState<Detail>('racks')
  const [pointer, setPointer] = useState<Hover | null>(null)
  const detail = mode === 'auto' ? autoStep : mode
  // Switching detail unmounts the hovered box without a pointer-out event, so drop hovers from another level.
  const hover = pointer?.detail === detail ? pointer : null
  const [boxes, faded] = useMemo(() => {
    const all = warehouse.boxes[detail]
    const typeOf =
      detail === 'bins'
        ? productTypeOf
        : detail === 'levels'
          ? levelTypeById
          : null
    if (!typeFilter || !typeOf) return [all, []]
    const match = (b: Box) => typeOf(b.id) === typeFilter
    return [all.filter(match), all.filter((b) => !match(b))]
  }, [detail, typeFilter])
  // Racks stay neutral; levels take the combined colour of their bins.
  const colorOf =
    detail === 'bins'
      ? productColorOf
      : detail === 'levels'
        ? levelColorOf
        : undefined

  const onHover = useCallback(
    (box: Box | null, e?: ThreeEvent<PointerEvent>) => {
      setPointer(
        box && e
          ? { box, detail, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY }
          : null,
      )
    },
    [detail],
  )

  function zoom(factor: number) {
    const controls = controlsRef.current
    if (!controls) return
    const camera = controls.object as OrthographicCamera
    camera.zoom = Math.min(
      controls.maxZoom,
      Math.max(controls.minZoom, camera.zoom * factor),
    )
    camera.updateProjectionMatrix()
    controls.update()
  }

  const auto = mode === 'auto'

  if (!HAS_WEBGL2) {
    return (
      <p className="grid h-full place-items-center rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
        The 3D view needs WebGL, which is turned off or not supported here. Try
        another browser or turn on hardware acceleration.
      </p>
    )
  }

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-900 [&_canvas]:cursor-grab [&_canvas:active]:cursor-grabbing">
      <Canvas orthographic frameloop="demand">
        <ambientLight intensity={1.3} />
        <directionalLight position={[-12, 30, 18]} intensity={1.5} />
        <CameraController
          target={warehouse.center}
          size={warehouse.size}
          controlsRef={controlsRef}
        />
        <DetailTracker controlsRef={controlsRef} onChange={setAutoStep} />
        <Floor />
        <Racks3D
          key={detail}
          boxes={boxes}
          colorOf={colorOf}
          onHover={onHover}
        />
        {/* Filtered-out boxes stay as faint context; no hover so they never steal it from the boxes behind. */}
        {faded.length > 0 && (
          <Racks3D
            key={`${detail}-faded`}
            boxes={faded}
            opacity={0.25}
          />
        )}
        {hover && (
          <lineSegments
            geometry={UNIT_EDGES}
            position={hover.box.position}
            scale={hover.box.size}
          >
            <lineBasicMaterial color="#0b1020" depthTest={false} />
          </lineSegments>
        )}
      </Canvas>

      {/* Blue means the zoom is choosing the detail; dark means it is locked. */}
      <div className="absolute top-3 right-16 left-3 flex w-fit flex-wrap items-center gap-1 rounded-xl bg-white/90 p-1 shadow-sm ring-1 ring-slate-200 backdrop-blur">
        <button
          type="button"
          aria-pressed={auto}
          title="Follow the zoom level"
          onClick={() => setMode(auto ? autoStep : 'auto')}
          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
            auto
              ? 'bg-blue-50 text-blue-700'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <span
            aria-hidden
            className={`size-1.5 rounded-full ${auto ? 'bg-blue-600' : 'bg-slate-300'}`}
          />
          Auto
        </button>
        <span aria-hidden className="h-5 w-px bg-slate-200" />
        <fieldset className="flex gap-0.5">
          <legend className="sr-only">Detail level</legend>
          {DETAILS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={detail === value}
              onClick={() => setMode(value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                detail !== value
                  ? 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                  : auto
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-900 text-white shadow-sm'
              }`}
            >
              {label}
            </button>
          ))}
        </fieldset>
      </div>

      <div className="absolute top-3 right-3 flex flex-col divide-y divide-slate-200 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          onClick={() => zoom(1.4)}
          className={TOOL}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          onClick={() => zoom(1 / 1.4)}
          className={TOOL}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Reset view"
          title="Reset view"
          onClick={() => resetView(controlsRef.current)}
          className={TOOL}
        >
          ↺
        </button>
      </div>

      {hover && (
        <div
          className="pointer-events-none absolute top-0 left-0 rounded-md bg-slate-900 px-2 py-1 font-mono text-xs font-semibold whitespace-nowrap text-white shadow-md"
          style={{
            transform: `translate(${hover.x + 14}px, ${hover.y + 14}px)`,
          }}
        >
          {hover.box.id}
        </div>
      )}
      <p className="pointer-events-none absolute bottom-2.5 left-3 text-xs text-slate-500">
        Drag to move | right-drag to rotate | scroll to zoom
      </p>
    </div>
  )
}

// Reports the auto detail level whenever the zoom crosses a threshold.
function DetailTracker({
  controlsRef,
  onChange,
}: {
  controlsRef: RefObject<MapControls | null>
  onChange: (detail: Detail) => void
}) {
  const camera = useThree((state) => state.camera) as OrthographicCamera
  const last = useRef<Detail | null>(null)
  useFrame(() => {
    const controls = controlsRef.current
    if (!controls) return
    const next = autoDetail(camera.zoom / controls.zoom0)
    if (next !== last.current) {
      last.current = next
      onChange(next)
    }
  })
  return null
}

function Floor() {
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
      <mesh position={[unloading.x, 0.02, unloading.z]}>
        <boxGeometry args={[9, 0.04, 3]} />
        <meshLambertMaterial color="#f2b8c6" />
      </mesh>
    </>
  )
}
