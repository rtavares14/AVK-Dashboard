import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, type ThreeEvent } from '@react-three/fiber'
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  EdgesGeometry,
  Vector3,
} from 'three'
import type { MapControls } from 'three/examples/jsm/controls/MapControls.js'
import type { PlannedOrder } from '../layout/OrdersPanel.tsx'
import { CameraController, DetailTracker } from './CameraController.tsx'
import { DetailSwitch, type DetailMode } from './DetailSwitch.tsx'
import { Floor } from './Floor.tsx'
import { LocationPopup, type Location } from './LocationPopup.tsx'
import { NEUTRAL, Racks3D } from './Racks3D.tsx'
import { RowLabels, RowLabelTracker, useLabelElements } from './RowLabels.tsx'
import { ZoomControls } from './ZoomControls.tsx'
import type { Box, Detail, Warehouse } from './floorPlan.ts'
import type { MapLayersState } from '../features/MapLayers.tsx'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'

const UNIT_EDGES = new EdgesGeometry(new BoxGeometry())
const ROUTE_HEIGHT = 0.16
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

function PickNumberMarker({
  position,
  numbers,
  binCode,
  level,
  quantity,
}: {
  position: [number, number, number]
  numbers: number[]
  binCode: string
  level: number
  quantity: number
}) {
  const label = numbers.length > 0 ? numbers.join(', ') : '?'

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 900
    canvas.height = 128

    const context = canvas.getContext('2d')
    if (!context) return null

    // Blue numbered circle
    context.beginPath()
    context.arc(64, 64, 59, 0, Math.PI * 2)
    context.fillStyle = '#2563eb'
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

    const binText = binCode
    const levelText = `L${level}`
    const quantityText = `Take ${quantity}`

    const gap = 12
    const padding = 8
    const rectX = 132
    const rectY = 25
    const rectHeight = 78

    let fontSize = 44

    const measureLabels = (size: number) => {
      context.font = `bold ${size}px Arial`

      return (
        context.measureText(binText).width +
        context.measureText(levelText).width +
        context.measureText(quantityText).width +
        gap * 2
      )
    }

    while (
      fontSize > 12 &&
      measureLabels(fontSize) > canvas.width - rectX - padding
    ) {
      fontSize--
    }

    context.font = `bold ${fontSize}px Arial`

    const textWidth = measureLabels(fontSize)
    const rectWidth = Math.ceil(textWidth + padding * 2)

    context.fillStyle = '#111827'
    context.fillRect(rectX, rectY, rectWidth, rectHeight)

    context.fillStyle = '#ffffff'
    context.textBaseline = 'middle'
    context.textAlign = 'left'

    let x = rectX + padding

    context.fillText(binText, x, 64)
    x += context.measureText(binText).width + gap

    context.fillText(levelText, x, 64)
    x += context.measureText(levelText).width + gap

    context.fillText(quantityText, x, 64)

    return new CanvasTexture(canvas)
  }, [label, binCode, level, quantity])

  useEffect(() => {
    return () => texture?.dispose()
  }, [texture])

  if (!texture) return null

  return (
    <sprite
      position={position}
      center={[64 / 900, 0.5]}
      scale={[12, 2, 2]}
      renderOrder={10}
    >
      <spriteMaterial
        map={texture}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  )
}

export function WarehouseScene({
  warehouse,
  colors,
  mapLayers,
  levelLimit,
  selectedOrder,
}: {
  warehouse: Warehouse
  /** Colour per location ID; missing IDs stay neutral */
  colors: Map<string, string> | null
  mapLayers: MapLayersState
  /** Highest level drawn; null draws all */
  levelLimit: number | null
  selectedOrder: PlannedOrder | null
}) {
  const controlsRef = useRef<MapControls>(null)
  const labelElements = useLabelElements()
  const [mode, setMode] = useState<DetailMode>('auto')
  const previousOrderId = useRef<number | null>(null)

  useEffect(() => {
    const currentOrderId = selectedOrder?.orderId ?? null

    if (currentOrderId !== null && currentOrderId !== previousOrderId.current) {
      setMode('bins')
    }

    previousOrderId.current = currentOrderId
  }, [selectedOrder?.orderId])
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
    () =>
      new Set(
        selectedOrder?.stops
          .map((stop) => stop.binCode.trim())
          .filter(Boolean) ?? [],
      ),
    [selectedOrder],
  )

  //Store which racks have been selected within the order.
  const selectedRackIds = useMemo(() => {
    const rackIds = new Set<string>()

    for (const binId of selectedBinIds) {
      const rackId = binId.replace(/-\d+-\d+$/, '')
      rackIds.add(rackId)
    }

    return rackIds
  }, [selectedBinIds])

  // Store which levels have been selected within the order.
  const selectedLevelIds = useMemo(() => {
    const levelIds = new Set<string>()

    for (const bin of warehouse.boxes.bins) {
      if (!selectedBinIds.has(bin.id)) continue

      // A-01-2-3 becomes A-01-x-3.
      const rackId = bin.id.replace(/-\d+-\d+$/, '')
      levelIds.add(`${rackId}-x-${bin.level}`)
    }

    return levelIds
  }, [warehouse.boxes.bins, selectedBinIds])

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
  // Define which colour is needed for each bin when switching between transparent and non-transparent.
  const colorOf = useCallback(
    (id: string) => colors?.get(id) ?? NEUTRAL,
    [colors],
  )

  // Determine which identification numbers need to return.
  const pickedIds = useMemo(() => {
    if (!selectedOrder) return null

    switch (detail) {
      case 'racks':
        return selectedRackIds

      case 'levels':
        return selectedLevelIds

      case 'bins':
        return selectedBinIds

      default:
        return null
    }
  }, [selectedOrder, detail, selectedRackIds, selectedLevelIds, selectedBinIds])

  // Define the lines of the routes to be displayed on the map.
  const routeLines = useMemo(() => {
    if (!routeGeometry) return null

    const positions = routeGeometry.attributes.position.array

    const geometry = new LineGeometry()

    geometry.setPositions(Array.from(positions))

    // Define the outlines of the routes.
    const outline = new Line2(
      geometry,
      new LineMaterial({
        color: '#ffffff',
        linewidth: 12,
        worldUnits: false,
        depthTest: false,
      }),
    )

    // Define the centre of the lines.
    const centre = new Line2(
      geometry,
      new LineMaterial({
        color: '#2563eb',
        linewidth: 7,
        worldUnits: false,
        depthTest: false,
      }),
    )

    outline.renderOrder = 1
    centre.renderOrder = 2

    return { outline, centre }
  }, [routeGeometry])

  useEffect(() => {
    return () => {
      if (!routeLines) return // If route lines are not designed, dispose of material.

      routeLines.outline.geometry.dispose()
      routeLines.outline.material.dispose()

      routeLines.centre.geometry.dispose()
      routeLines.centre.material.dispose()
    }
  }, [routeLines])

  // Return the product number based on the bin.
  const productNumbersByBin = useMemo(() => {
    const numbers = new Map<string, number[]>()

    selectedOrder?.products.forEach((product, index) => {
      const binCode = product.binCode?.trim()
      if (!binCode) return

      const existing = numbers.get(binCode) ?? []
      existing.push(index + 1)

      numbers.set(binCode, existing)
    })

    return numbers
  }, [selectedOrder])

  // Return the product quantity by bin.
  const productQuantityByBin = useMemo(() => {
    const quantities = new Map<string, number>()

    selectedOrder?.products.forEach((product) => {
      const binCode = product.binCode?.trim()
      if (!binCode) return

      quantities.set(
        binCode,
        (quantities.get(binCode) ?? 0) + (product.quantity ?? 0),
      )
    })

    return quantities
  }, [selectedOrder])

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
        {routeLines && (
          <>
            <primitive object={routeLines.outline} />
            <primitive object={routeLines.centre} />
          </>
        )}

        {selectedOrder?.stops.map((stop, index) => {
          const binCode = stop.binCode.trim()
          const endPoint = stop.point
          const bin = warehouse.boxes.bins.find((bin) => bin.id === binCode)

          return (
            <PickNumberMarker
              key={`${binCode}-${index}`}
              position={[endPoint.x, ROUTE_HEIGHT + 0.2, endPoint.y]}
              numbers={productNumbersByBin.get(binCode) ?? []}
              binCode={binCode}
              level={bin?.level ?? 0}
              quantity={productQuantityByBin.get(binCode) ?? 0}
            />
          )
        })}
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
          pickedIds={pickedIds}
          onHover={onHover}
          onSelect={(box) => setSelected({ id: box.id, detail })}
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
