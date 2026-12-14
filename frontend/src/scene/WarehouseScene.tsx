import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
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

function getPickMarkerScale(relativeZoom: number): number {
  return Math.min(2.8, Math.max(0.55, Math.sqrt(relativeZoom) * 1.6))
}

function MarkerZoomTracker({
  controlsRef,
  onChange,
}: {
  controlsRef: React.RefObject<MapControls | null>
  onChange: (zoom: number) => void
}) {
  const camera = useThree((state) => state.camera)
  const lastZoom = useRef<number | null>(null)

  useFrame(() => {
    const controls = controlsRef.current

    if (!controls) return

    const relativeZoom = camera.zoom / controls.zoom0

    if (
      lastZoom.current === null ||
      Math.abs(relativeZoom - lastZoom.current) >= 0.02
    ) {
      lastZoom.current = relativeZoom
      onChange(relativeZoom)
    }
  })

  return null
}

function PickNumberMarker({
  position,
  numbers,
  binCode,
  level,
  quantity,
  selected,
  relativeZoom,
  onClick,
  showBinLabel,
  showDetails,
}: {
  position: [number, number, number]
  numbers: number[]
  binCode: string
  level: number
  quantity: number
  selected: boolean
  relativeZoom: number
  onClick: () => void
  showBinLabel: boolean
  showDetails: boolean
}) {
  const label = numbers.length > 0 ? numbers.join(', ') : '?'

  const markerScale = getPickMarkerScale(relativeZoom)

  // Make the marker much larger when fully zoomed out.
  const circleRadius = 58
  const numberFontSize = 48

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 900
    canvas.height = 220

    const context = canvas.getContext('2d')
    if (!context) return null

    // Draw the numbered circle.
    context.beginPath()
    context.arc(64, 158, circleRadius, 0, Math.PI * 2)

    context.fillStyle = selected ? '#2563eb' : '#ffffff'
    context.fill()

    context.lineWidth = 6
    context.strokeStyle = selected ? '#ffffff' : '#2563eb'
    context.stroke()

    context.fillStyle = selected ? '#ffffff' : '#2563eb'
    context.textAlign = 'center'
    context.textBaseline = 'middle'

    context.font =
      label.length > 4
        ? `bold ${Math.max(numberFontSize - 12, 24)}px Arial`
        : `bold ${numberFontSize}px Arial`

    context.fillText(label, 64, 160, circleRadius * 1.8)

    // Draw the black rectangle only when the zoom allows it.
    if (showBinLabel) {
      const binText = binCode
      const levelText = `L${level}`
      const quantityText = `Take ${quantity}`

      const rectX = 0
      const rectY = 8

      const fontSize = 40
      const detailFontSize = fontSize - 8
      const rectHeight = 64
      const gap = 12
      const padding = 12

      const labels = showDetails
        ? [
            { text: binText, bold: true, fontSize, alpha: 1 },
            {
              text: levelText,
              bold: false,
              fontSize: detailFontSize,
              alpha: 0.6,
            },
            {
              text: quantityText,
              bold: false,
              fontSize: detailFontSize,
              alpha: 0.6,
            },
          ]
        : [{ text: binText, bold: true, fontSize, alpha: 1 }]

      let textWidth = 0

      for (const item of labels) {
        context.font = `${item.bold ? 'bold ' : ''}${item.fontSize}px Arial`
        textWidth += context.measureText(item.text).width
      }

      textWidth += gap * (labels.length - 1)

      const rectWidth = Math.ceil(textWidth + padding * 2)

      context.fillStyle = '#000000'
      context.fillRect(rectX, rectY, rectWidth, rectHeight)

      context.textBaseline = 'middle'
      context.textAlign = 'left'

      let x = rectX + padding
      const textY = rectY + rectHeight / 2

      for (const item of labels) {
        context.globalAlpha = item.alpha
        context.fillStyle = '#ffffff'
        context.font = `${item.bold ? 'bold ' : ''}${item.fontSize}px Arial`

        context.fillText(item.text, x, textY)

        x += context.measureText(item.text).width + gap
      }

      context.globalAlpha = 1
    }

    return new CanvasTexture(canvas)
  }, [
    label,
    binCode,
    level,
    quantity,
    selected,
    showBinLabel,
    showDetails,
    circleRadius,
    numberFontSize,
  ])

  useEffect(() => {
    return () => texture?.dispose()
  }, [texture])

  if (!texture) return null

  return (
    <sprite
      position={position}
      center={[64 / 900, 1 - 158 / 220]}
      scale={[12 * markerScale, 2.93 * markerScale, 2]}
      renderOrder={10}
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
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

function PickMarkerRackConnector({
  markerPositions,
  branchY,
  stemEndY,
}: {
  markerPositions: [number, number, number][]
  branchY: number
  stemEndY: number
}) {
  const geometry = useMemo(() => {
    const points: Vector3[] = []

    const xs = markerPositions.map(([x]) => x)
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const centreX = (minX + maxX) / 2

    const z =
      markerPositions.reduce((sum, position) => sum + position[2], 0) /
      markerPositions.length

    // Individual vertical branches from each marker.
    for (const [x, y] of markerPositions) {
      points.push(new Vector3(x, y, z), new Vector3(x, branchY, z))
    }

    // One horizontal bar connecting all branches.
    points.push(new Vector3(minX, branchY, z), new Vector3(maxX, branchY, z))

    // One central stem descending towards the rack.
    points.push(
      new Vector3(centreX, branchY, z),
      new Vector3(centreX, stemEndY, z),
    )

    return new BufferGeometry().setFromPoints(points)
  }, [markerPositions, branchY, stemEndY])

  useEffect(() => {
    return () => geometry.dispose()
  }, [geometry])

  return (
    <lineSegments geometry={geometry} renderOrder={9}>
      <lineBasicMaterial color="#2563eb" depthTest={false} depthWrite={false} />
    </lineSegments>
  )
}

export function WarehouseScene({
  warehouse,
  colors,
  mapLayers,
  levelLimit,
  selectedOrder,
  selectedPickIndices,
  onSelectPickIndices,
}: {
  warehouse: Warehouse
  /** Colour per location ID; missing IDs stay neutral */
  colors: Map<string, string> | null
  mapLayers: MapLayersState
  /** Highest level drawn; null draws all */
  levelLimit: number | null
  selectedOrder: PlannedOrder | null
  selectedPickIndices: number[]
  onSelectPickIndices: (indices: number[]) => void
}) {
  const controlsRef = useRef<MapControls>(null)
  const labelElements = useLabelElements()
  const [mode, setMode] = useState<DetailMode>('auto')
  const [relativeZoom, setRelativeZoom] = useState(1)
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

  // Find the highest bin position in each rack.
  const rackTopById = useMemo(() => {
    const rackTops = new Map<string, number>()

    for (const bin of warehouse.boxes.bins) {
      // A-01-2-3 becomes A-01.
      const rackId = bin.id.replace(/-\d+-\d+$/, '')
      const binTop = bin.position[1] + bin.size[1] / 2

      rackTops.set(rackId, Math.max(rackTops.get(rackId) ?? -Infinity, binTop))
    }

    return rackTops
  }, [warehouse.boxes.bins])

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

  // Draw a branch from each aisle waypoint to the ground position beneath its bin.
  const routeBranchLines = useMemo(() => {
    if (!selectedOrder) return []

    return selectedOrder.stops.flatMap((stop) => {
      const binCode = stop.binCode.trim()
      const bin = warehouse.boxes.bins.find((item) => item.id === binCode)

      if (!bin) return []

      const geometry = new LineGeometry()

      geometry.setPositions([
        stop.point.x,
        ROUTE_HEIGHT,
        stop.point.y,
        bin.position[0],
        ROUTE_HEIGHT,
        bin.position[2],
      ])

      const outline = new Line2(
        geometry,
        new LineMaterial({
          color: '#ffffff',
          linewidth: 12,
          worldUnits: false,
          depthTest: false,
        }),
      )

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

      return [{ outline, centre }]
    })
  }, [selectedOrder, warehouse.boxes.bins])

  useEffect(() => {
    return () => {
      for (const branch of routeBranchLines) {
        branch.outline.geometry.dispose()
        branch.outline.material.dispose()
        branch.centre.material.dispose()
      }
    }
  }, [routeBranchLines])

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

  const markerOffsetsByBin = useMemo(() => {
    const offsets = new Map<string, number>()

    if (!selectedOrder) return offsets

    const binsByRack = new Map<string, string[]>()

    for (const stop of selectedOrder.stops) {
      const binCode = stop.binCode.trim()
      const bin = warehouse.boxes.bins.find((item) => item.id === binCode)

      if (!bin) continue

      const rackId = bin.id.replace(/-\d+-\d+$/, '')
      const existing = binsByRack.get(rackId) ?? []

      if (!existing.includes(binCode)) {
        existing.push(binCode)
        binsByRack.set(rackId, existing)
      }
    }

    for (const binCodes of binsByRack.values()) {
      if (binCodes.length < 2) continue

      // Sort by level so marker positions are deterministic.
      const sortedBins = binCodes.toSorted((a, b) => {
        const binA = warehouse.boxes.bins.find((bin) => bin.id === a)
        const binB = warehouse.boxes.bins.find((bin) => bin.id === b)

        return (binA?.level ?? 0) - (binB?.level ?? 0)
      })

      sortedBins.forEach((binCode, index) => {
        offsets.set(binCode, (index - (sortedBins.length - 1) / 2) * 5)
      })
    }

    return offsets
  }, [selectedOrder, warehouse.boxes.bins])

  const markerConnectorGroups = useMemo(() => {
    const groups = new Map<
      string,
      {
        markerPositions: [number, number, number][]
        branchY: number
        stemEndY: number
      }
    >()

    if (!selectedOrder) return []
    if (relativeZoom < 1.2) return []

    const processedBins = new Set<string>()
    const markerScale = getPickMarkerScale(relativeZoom)
    const markerRadius = (46 / 220) * (2.93 * markerScale)

    for (const stop of selectedOrder.stops) {
      const binCode = stop.binCode.trim()

      if (processedBins.has(binCode)) continue
      processedBins.add(binCode)

      const bin = warehouse.boxes.bins.find((item) => item.id === binCode)

      if (!bin) continue

      const rackId = bin.id.replace(/-\d+-\d+$/, '')
      const rackTop = rackTopById.get(rackId)

      if (rackTop === undefined) continue

      const markerY = rackTop + 5.5
      const branchY = markerY - markerRadius - 1.5
      const markerOffset = markerOffsetsByBin.get(binCode) ?? 0

      // Start the connector at the bottom of the numbered circle.
      const markerPosition: [number, number, number] = [
        bin.position[0] + markerOffset,
        markerY - markerRadius,
        bin.position[2],
      ]

      const existing = groups.get(rackId)

      if (existing) {
        existing.markerPositions.push(markerPosition)
      } else {
        groups.set(rackId, {
          markerPositions: [markerPosition],
          branchY,
          stemEndY: rackTop,
        })
      }
    }

    return Array.from(groups.entries())
      .filter(([, group]) => group.markerPositions.length > 1)
      .map(([rackId, group]) => ({
        rackId,
        ...group,
      }))
  }, [
    selectedOrder,
    warehouse.boxes.bins,
    rackTopById,
    markerOffsetsByBin,
    relativeZoom,
  ])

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
        onPointerMissed={() => {
          setSelected(null)
          onSelectPickIndices([])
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

        <MarkerZoomTracker
          controlsRef={controlsRef}
          onChange={setRelativeZoom}
        />
        <Floor warehouse={warehouse} showDock={mapLayers.loadingDock} />
        {routeLines && (
          <>
            <primitive object={routeLines.outline} />
            <primitive object={routeLines.centre} />
          </>
        )}

        {routeBranchLines.map((branch, index) => (
          <group key={`route-branch-${index}`}>
            <primitive object={branch.outline} />
            <primitive object={branch.centre} />
          </group>
        ))}
        {markerConnectorGroups.map((group) => (
          <PickMarkerRackConnector
            key={group.rackId}
            markerPositions={group.markerPositions}
            branchY={group.branchY}
            stemEndY={group.stemEndY}
          />
        ))}

        {selectedOrder?.stops
          .filter(
            (stop, index, stops) =>
              stops.findIndex(
                (item) => item.binCode.trim() === stop.binCode.trim(),
              ) === index,
          )
          .map((stop, index) => {
            const binCode = stop.binCode.trim()

            const bin = warehouse.boxes.bins.find((item) => item.id === binCode)

            if (!bin) return null

            const rackId = bin.id.replace(/-\d+-\d+$/, '')
            const rackTop = rackTopById.get(rackId)

            if (rackTop === undefined) return null

            const markerY = rackTop + 5.5
            const markerOffset = markerOffsetsByBin.get(binCode) ?? 0

            const markerPosition: [number, number, number] = [
              bin.position[0] + markerOffset,
              markerY,
              bin.position[2],
            ]

            return (
              <group key={`${binCode}-${index}`}>
                <PickNumberMarker
                  position={markerPosition}
                  numbers={productNumbersByBin.get(binCode) ?? []}
                  binCode={binCode}
                  level={bin.level ?? 0}
                  quantity={productQuantityByBin.get(binCode) ?? 0}
                  selected={(productNumbersByBin.get(binCode) ?? []).some(
                    (number) => selectedPickIndices.includes(number - 1),
                  )}
                  relativeZoom={relativeZoom}
                  onClick={() => {
                    const indices = (
                      productNumbersByBin.get(binCode) ?? []
                    ).map((number) => number - 1)

                    onSelectPickIndices(indices)
                  }}
                  showBinLabel={relativeZoom >= 1.15}
                  showDetails={relativeZoom >= 1.65}
                />
              </group>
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
          onSelect={(box) => {
            setSelected({ id: box.id, detail })
            onSelectPickIndices([])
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
