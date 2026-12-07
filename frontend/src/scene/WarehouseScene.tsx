import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, type ThreeEvent } from '@react-three/fiber'
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  EdgesGeometry,
  Line,
  LineBasicMaterial,
  Vector3,
} from 'three'
import { BoxGeometry, Color, EdgesGeometry } from 'three'
import type { MapControls } from 'three/examples/jsm/controls/MapControls.js'
import {
  BinOverlay,
  OverlayTracker,
  useOverlay,
  type BinMarker,
} from './BinOverlay.tsx'
import type { PlannedOrder } from '../layout/OrdersPanel.tsx'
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
const ROUTE_HEIGHT = 0.16
const MARKER_COLOURS = { from: '#2563eb', to: '#059669' }
const ORDER_HIGHLIGHT = '#f97316'
const FADE = new Color('#eef2f7')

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
    selectedOrder: PlannedOrder | null
    onBinClick?: (binCode: string) => void
    placement?: PlacementEntry[] | null
    editing?: boolean
    markers?: BinMarker[]
    popup?: { binCode: string; content: ReactNode } | null
    overlay?: ReactNode
    fade?: boolean
}

function PickNumberMarker({
                              position,
                              numbers,
                              binCode,
                          }: {
    position: [number, number, number]
    numbers: number[]
    binCode: string
}) {
    const label = numbers.length > 0 ? numbers.join(', ') : '?'

    const texture = useMemo(() => {
        const canvas = document.createElement('canvas')
        canvas.width = 384
        canvas.height = 128

        const context = canvas.getContext('2d')
        if (!context) return null

        // Orange numbered circle
        context.beginPath()
        context.arc(64, 64, 59, 0, Math.PI * 2)
        context.fillStyle = '#c2410c'
        context.fill()

        context.lineWidth = 6
        context.strokeStyle = '#ffffff'
        context.stroke()

        context.fillStyle = '#ffffff'
        context.textAlign = 'center'
        context.textBaseline = 'middle'
        context.font =
            label.length > 4
                ? 'bold 28px Arial'
                : label.length > 2
                    ? 'bold 36px Arial'
                    : 'bold 48px Arial'

        context.fillText(label, 64, 66, 108)

        // Black bin-code label
        context.fillStyle = '#111827'
        context.fillRect(132, 25, 244, 78)

        context.fillStyle = '#ffffff'
        context.textAlign = 'center'
        context.textBaseline = 'middle'
        context.font = 'bold 32px Arial'
        context.fillText(binCode, 254, 64, 224)

        return new CanvasTexture(canvas)
    }, [label, binCode])

    useEffect(() => {
        return () => texture?.dispose()
    }, [texture])

    if (!texture) return null

    return (
        <sprite position={position} scale={[6, 2, 2]}>
            <spriteMaterial map={texture} transparent depthTest={false} />
        </sprite>
    )
}

export function WarehouseScene({
  warehouse,
  colors,
  mapLayers,
  levelLimit,
                                   selectedOrder,
                                   onBinClick,
                                   placement,
                                   editing = false,
                                   markers = [],
                                   popup = null,
                                   overlay,
                                   fade = false,
                               }: Props) {
  const overlayRef = useOverlay()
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
  const chosen = editing ? 'bins' : mode === 'auto' ? autoStep : mode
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

  const routeGeometry = useMemo(() => {
    if (!selectedOrder || selectedOrder.path.length < 2) {
      return null
    }

    return new BufferGeometry().setFromPoints(
      selectedOrder.path.map(
        (point) => new Vector3(point.x, ROUTE_HEIGHT, point.y),
      ),
    )
  }, [selectedOrder])

  useEffect(() => {
    return () => routeGeometry?.dispose()
  }, [routeGeometry])

  const selectedBinIds = useMemo(
    () => new Set(selectedOrder?.stops.map((stop) => stop.binCode) ?? []),
    [selectedOrder],
  )

  const selectedRackIds = useMemo(() => {
    const rackIds = new Set<string>()

    for (const bin of warehouse.boxes.bins) {
      if (!selectedBinIds.has(bin.id)) continue

      // Rack IDs are the bin ID without its final bin and level segments.
      const rackId = bin.id.replace(/-\\d+-\\d+$/, '')
      rackIds.add(rackId)
    }

    return rackIds
  }, [warehouse, selectedBinIds])

  const selectedLevelIds = useMemo(() => {
    const levelIds = new Set<string>()

    for (const bin of warehouse.boxes.bins) {
      if (!selectedBinIds.has(bin.id)) continue

      const rackId = bin.id.replace(/-\\d+-\\d+$/, '')
      levelIds.add(`${rackId}-x-${bin.level}`)
    }

    return levelIds
  }, [warehouse, selectedBinIds])

  // Switching view unmounts the hovered box without a pointer-out event, so drop hovers from another view.
  const hover = pointer?.view === view ? pointer : null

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

    const binBoxes = useMemo(
        () => new Map(warehouse.boxes.bins.map((box) => [box.id, box])),
        [warehouse],
    )

    const markerTones = useMemo(() => {
        const tones = new Map<string, 'from' | 'to'>()

        for (const marker of markers) {
            tones.set(
                marker.binCode,
                marker.tone === 'from' ? 'from' : 'to',
            )
        }

        return tones
    }, [markers])

    const colorOf = useCallback(
        (id: string) => {
            // External marker colours take priority.
            const tone = markerTones.get(id)

            if (tone) {
                return MARKER_COLOURS[tone]
            }

            if (
                (detail === 'bins' && selectedBinIds.has(id)) ||
                (detail === 'levels' && selectedLevelIds.has(id)) ||
                (detail === 'racks' && selectedRackIds.has(id))
            ) {
                return ORDER_HIGHLIGHT
            }

            // Normal warehouse colours.
            const colour = colors?.get(id) ?? NEUTRAL

            // Optional fading.
            return fade
                ? new Color(colour).lerp(FADE, 0.7)
                : colour
        },
        [
            colors,
            detail,
            fade,
            markerTones,
            selectedBinIds,
            selectedLevelIds,
            selectedRackIds,
        ],
    )

    const placedMarkers = markers.flatMap((marker) => {
        const box = binBoxes.get(marker.binCode)
        return box ? [{ ...marker, box }] : []
    })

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
        onPointerMissed={() => setSelected(null)}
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
        {routeLine && <primitive object={routeLine} />}

        {selectedOrder?.stops.map((stop, index) => (
          <PickNumberMarker
            key={`${stop.binCode}-${index}`}
            position={[stop.point.x, ROUTE_HEIGHT + 0.2, stop.point.y]}
            numbers={productNumbersByBin.get(stop.binCode.trim()) ?? []}
            binCode={stop.binCode}
          />
        ))}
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
            if (editing) onBinClick?.(box.id)
            else setSelected({ id: box.id, detail })
          }}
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
        <OverlayTracker onFrame={overlayRef.onFrame} />
      </Canvas>

      {mapLayers.rackLabels && (
        <RowLabels labels={warehouse.rowLabels} elements={labelElements} />
      )}
      <DetailSwitch mode={mode} detail={detail} onChange={setMode} />
      <ZoomControls controlsRef={controlsRef} />
      {selected && !editing && (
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
      <BinOverlay overlay={overlayRef} markers={placedMarkers} />
      {popup && (
        <div className="absolute right-3 bottom-8 z-10 max-h-[70%] w-80 overflow-y-auto rounded-xl bg-white text-sm text-slate-900 shadow-lg ring-1 ring-slate-200">
          {popup.content}
        </div>
      )}
      {overlay}
      <p className="pointer-events-none absolute bottom-2.5 left-3 text-xs text-slate-500">
        {editing
          ? 'Click a bin to pick it · click another bin to drop it · scroll to zoom'
          : 'Drag to move | right-drag to rotate | scroll to zoom'}
      </p>
    </div>
  )
}
