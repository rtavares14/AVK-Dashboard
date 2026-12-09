import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, type ThreeEvent } from '@react-three/fiber'
import { BoxGeometry, EdgesGeometry } from 'three'
import type { MapControls } from 'three/examples/jsm/controls/MapControls.js'
import { CameraController, DetailTracker } from './CameraController.tsx'
import { DetailSwitch, type DetailMode } from './DetailSwitch.tsx'
import { Floor } from './Floor.tsx'
import { LocationPopup, type Location } from './LocationPopup.tsx'
import { NEUTRAL, Racks3D } from './Racks3D.tsx'
import { RowLabels, RowLabelTracker, useLabelElements } from './RowLabels.tsx'
import { ZoomControls } from './ZoomControls.tsx'
import type { PlacementEntry } from '../services/scenarioService.ts'
import type { Box, Detail, Warehouse } from './floorPlan.ts'
import type { MapLayersState } from '../features/MapLayers.tsx'

const UNIT_EDGES = new EdgesGeometry(new BoxGeometry())
// three.js needs WebGL2; without it the renderer throws and takes the whole page down.
const HAS_WEBGL2 = Boolean(
  document.createElement('canvas').getContext('webgl2'),
)

interface Hover {
  box: Box
  view: string
  x: number
  y: number
}

interface Props {
  warehouse: Warehouse
  /** Colour per location ID; missing IDs stay neutral */
  colors: Map<string, string> | null
  mapLayers: MapLayersState
  /** Highest level drawn; null draws all */
  levelLimit: number | null
  onBinClick?: (binCode: string) => void
  sourceBinCodes?: string[]
  targetBinCode?: string | null
  placement?: PlacementEntry[] | null
  popupLocked?: boolean
}

const SOURCE_COLOUR = '#2563eb'
const TARGET_COLOUR = '#059669'

export function WarehouseScene({
  warehouse,
  colors,
  mapLayers,
  levelLimit,
  onBinClick,
  sourceBinCodes,
  targetBinCode,
  placement,
  popupLocked,
}: Props) {
  const controlsRef = useRef<MapControls>(null)
  const labelElements = useLabelElements()
  const [mode, setMode] = useState<DetailMode>('auto')
  const [autoStep, setAutoStep] = useState<Detail>('racks')
  const [pointer, setPointer] = useState<Hover | null>(null)
  const [selected, setSelected] = useState<Location | null>(null)
  const binIds = useMemo(
    () => warehouse.boxes.bins.map((bin) => bin.id),
    [warehouse],
  )
  const chosen = mode === 'auto' ? autoStep : mode
  // A whole rack covers every level, so hiding levels shows the levels view instead.
  const detail = levelLimit !== null && chosen === 'racks' ? 'levels' : chosen
  const view = `${detail}-${levelLimit}`
  const boxes = useMemo(
    () =>
      levelLimit === null
        ? warehouse.boxes[detail]
        : warehouse.boxes[detail].filter((b) => b.level! <= levelLimit),
    [warehouse, detail, levelLimit],
  )
  // Switching view unmounts the hovered box without a pointer-out event, so drop hovers from another view.
  const hover = pointer?.view === view ? pointer : null

  const wasLocked = useRef(Boolean(popupLocked))
  useEffect(() => {
    if (wasLocked.current && !popupLocked) setSelected(null)
    wasLocked.current = Boolean(popupLocked)
  }, [popupLocked])

  const onHover = useCallback(
    (box: Box | null, e?: ThreeEvent<PointerEvent>) => {
      setPointer(
        box && e
          ? { box, view, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY }
          : null,
      )
    },
    [view],
  )

  const sourceSet = useMemo(
    () => new Set(sourceBinCodes ?? []),
    [sourceBinCodes],
  )

  const colorOf = useCallback(
    (id: string) =>
      sourceSet.has(id)
        ? SOURCE_COLOUR
        : id === targetBinCode
          ? TARGET_COLOUR
          : (colors?.get(id) ?? NEUTRAL),
    [colors, sourceSet, targetBinCode],
  )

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
      <Canvas
        orthographic
        frameloop="demand"
        // A still click on the floor or background, not a drag, closes the popup
        onPointerMissed={() => {
          if (!popupLocked) setSelected(null)
        }}
      >
        <ambientLight intensity={1.3} />
        <directionalLight position={[-12, 30, 18]} intensity={1.5} />
        <CameraController
          target={warehouse.center}
          size={warehouse.size}
          controlsRef={controlsRef}
        />
        <DetailTracker controlsRef={controlsRef} onChange={setAutoStep} />
        <Floor warehouse={warehouse} showDock={mapLayers.loadingDock} />
        {mapLayers.rackLabels && (
          <RowLabelTracker
            labels={warehouse.rowLabels}
            elements={labelElements}
          />
        )}
        <Racks3D
          key={view}
          boxes={boxes}
          colorOf={colorOf}
          onHover={onHover}
          onSelect={(box) => {
            if (detail === 'bins' && onBinClick && sourceSet.has(box.id)) return
            setSelected({ id: box.id, detail })
          }}
          onPick={
            detail === 'bins' && onBinClick
              ? (box) => onBinClick(box.id)
              : undefined
          }
        />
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

      {mapLayers.rackLabels && (
        <RowLabels labels={warehouse.rowLabels} elements={labelElements} />
      )}
      <DetailSwitch mode={mode} detail={detail} onChange={setMode} />
      <ZoomControls controlsRef={controlsRef} />
      {selected && (
        <LocationPopup
          // A new location mounts a new popup, which loads its contents once
          key={`${selected.detail}:${selected.id}`}
          location={selected}
          binIds={binIds}
          placement={placement}
          onClose={() => setSelected(null)}
        />
      )}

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
