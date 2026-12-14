
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
    type RefObject,
} from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import {
    BoxGeometry,
    BufferGeometry,
    CanvasTexture,
    Color,
    EdgesGeometry,
    Vector3,
} from 'three'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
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

const MARKER_COLOURS = {
    from: '#2563eb',
    to: '#059669',
}

const ORDER_HIGHLIGHT = '#f97316'
const FADE = new Color('#eef2f7')

// Keep the module safe when rendered outside the browser.
const HAS_WEBGL2 =
    typeof document !== 'undefined' &&
    Boolean(document.createElement('canvas').getContext('webgl2'))

interface Hover {
    box: Box
    view: string
    x: number
    y: number
}

interface Props {
    warehouse: Warehouse
    /** Colour per location ID; missing IDs stay neutral. */
    colors: Map<string, string> | null
    mapLayers: MapLayersState
    /** Highest level drawn; null draws all levels. */
    levelLimit: number | null

    selectedOrder: PlannedOrder | null
    selectedPickIndices: number[]
    onSelectPickIndices: (indices: number[]) => void

    onBinClick?: (binCode: string) => void
    placement?: PlacementEntry[] | null
    editing?: boolean
    markers?: BinMarker[]
    popup?: { binCode: string; content: ReactNode } | null
    overlay?: ReactNode
    fade?: boolean
}

function getPickMarkerScale(relativeZoom: number): number {
    return Math.min(2.8, Math.max(0.55, Math.sqrt(relativeZoom) * 1.6))
}

function MarkerZoomTracker({
                               controlsRef,
                               onChange,
                           }: {
    controlsRef: RefObject<MapControls | null>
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

    const circleRadius = 58
    const numberFontSize = 48

    const texture = useMemo(() => {
        const canvas = document.createElement('canvas')
        canvas.width = 900
        canvas.height = 220

        const context = canvas.getContext('2d')
        if (!context) return null

        // Numbered circle.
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

        // Bin information label.
        if (showBinLabel) {
            const labels = showDetails
                ? [
                    { text: binCode, bold: true, fontSize: 40, alpha: 1 },
                    { text: `L${level}`, bold: false, fontSize: 32, alpha: 0.6 },
                    {
                        text: `Take ${quantity}`,
                        bold: false,
                        fontSize: 32,
                        alpha: 0.6,
                    },
                ]
                : [{ text: binCode, bold: true, fontSize: 40, alpha: 1 }]

            const rectX = 0
            const rectY = 8
            const rectHeight = 64
            const gap = 12
            const padding = 12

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

// Connector from the picking marker to its bin.
function PickMarkerConnector({
                                 points,
                             }: {
    points: [number, number, number][]
}) {
    const geometry = useMemo(
        () =>
            new BufferGeometry().setFromPoints(
                points
                    .flatMap((point, index) =>
                        index === 0 || index === points.length - 1
                            ? [point]
                            : [point, point],
                    )
                    .map((point) => new Vector3(...point)),
            ),
        [points],
    )

    useEffect(() => {
        return () => geometry.dispose()
    }, [geometry])

    return (
        <lineSegments geometry={geometry} renderOrder={9}>
            <lineBasicMaterial
                color="#2563eb"
                depthTest={false}
                depthWrite={false}
            />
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
    const [relativeZoom, setRelativeZoom] = useState(1)
    const [autoStep, setAutoStep] = useState<Detail>('racks')
    const [pointer, setPointer] = useState<Hover | null>(null)
    const [selected, setSelected] = useState<Location | null>(null)

    const previousOrderId = useRef<number | null>(null)

    // Switch to the bin view when a different order is selected.
    useEffect(() => {
        const currentOrderId = selectedOrder?.orderId ?? null

        if (
            currentOrderId !== null &&
            currentOrderId !== previousOrderId.current
        ) {
            setMode('bins')
        }

        previousOrderId.current = currentOrderId
    }, [selectedOrder?.orderId])

    const binIds = useMemo(
        () => warehouse.boxes.bins.map((bin) => bin.id),
        [warehouse],
    )

    const binBoxes = useMemo(
        () => new Map(warehouse.boxes.bins.map((bin) => [bin.id, bin])),
        [warehouse],
    )

    // Determine which detail level is displayed.
    const chosen = editing ? 'bins' : mode === 'auto' ? autoStep : mode

    const detail =
        levelLimit !== null && chosen === 'racks' ? 'levels' : chosen

    const view = `${detail}-${levelLimit}`

    const boxes = useMemo(
        () =>
            levelLimit === null
                ? warehouse.boxes[detail]
                : warehouse.boxes[detail].filter((box) => box.level! <= levelLimit),
        [warehouse, detail, levelLimit],
    )

    // Route geometry for the selected order.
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

    // Create a thick route with a white outline and blue centre.
    const routeLines = useMemo(() => {
        if (!routeGeometry) return null

        const positions = routeGeometry.attributes.position.array
        const geometry = new LineGeometry()

        geometry.setPositions(Array.from(positions))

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

        return { outline, centre }
    }, [routeGeometry])

    useEffect(() => {
        return () => {
            if (!routeLines) return

            routeLines.outline.material.dispose()
            routeLines.centre.material.dispose()

            // Both lines share the same geometry.
            routeLines.outline.geometry.dispose()
        }
    }, [routeLines])

    // Selected order bins.
    const selectedBinIds = useMemo(
        () =>
            new Set(
                selectedOrder?.stops
                    .map((stop) => stop.binCode.trim())
                    .filter(Boolean) ?? [],
            ),
        [selectedOrder],
    )

    const selectedRackIds = useMemo(() => {
        const rackIds = new Set<string>()

        for (const binId of selectedBinIds) {
            rackIds.add(binId.replace(/-\d+-\d+$/, ''))
        }

        return rackIds
    }, [selectedBinIds])

    const selectedLevelIds = useMemo(() => {
        const levelIds = new Set<string>()

        for (const bin of warehouse.boxes.bins) {
            if (!selectedBinIds.has(bin.id)) continue

            const rackId = bin.id.replace(/-\d+-\d+$/, '')
            levelIds.add(`${rackId}-x-${bin.level}`)
        }

        return levelIds
    }, [warehouse.boxes.bins, selectedBinIds])

    // Highest bin position in each rack.
    const rackTopById = useMemo(() => {
        const rackTops = new Map<string, number>()

        for (const bin of warehouse.boxes.bins) {
            const rackId = bin.id.replace(/-\d+-\d+$/, '')
            const binTop = bin.position[1] + bin.size[1] / 2

            rackTops.set(
                rackId,
                Math.max(rackTops.get(rackId) ?? -Infinity, binTop),
            )
        }

        return rackTops
    }, [warehouse.boxes.bins])

    // Product picking numbers grouped by bin.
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

    // Total quantity to pick from each bin.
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

    // Calculate horizontal offsets for markers sharing a rack.
    const markerOffsetsByBin = useMemo(() => {
        const offsets = new Map<string, number>()

        if (!selectedOrder) return offsets

        const binsByRack = new Map<string, string[]>()

        for (const stop of selectedOrder.stops) {
            const binCode = stop.binCode.trim()
            const bin = binBoxes.get(binCode)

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

            const sortedBins = [...binCodes].sort((a, b) => {
                const binA = binBoxes.get(a)
                const binB = binBoxes.get(b)

                return (binA?.level ?? 0) - (binB?.level ?? 0)
            })

            sortedBins.forEach((binCode, index) => {
                offsets.set(
                    binCode,
                    (index - (sortedBins.length - 1) / 2) * 5,
                )
            })
        }

        return offsets
    }, [selectedOrder, binBoxes])

    // Route branches connecting aisle waypoints to their bins.
    const routeBranchLines = useMemo(() => {
        if (!selectedOrder) return []

        return selectedOrder.stops.flatMap((stop) => {
            const binCode = stop.binCode.trim()
            const bin = binBoxes.get(binCode)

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
    }, [selectedOrder, binBoxes])

    useEffect(() => {
        return () => {
            for (const branch of routeBranchLines) {
                branch.outline.geometry.dispose()
                branch.outline.material.dispose()
                branch.centre.material.dispose()
            }
        }
    }, [routeBranchLines])

    // Connect each marker to its bin, accounting for marker offsets.
    const markerConnectors = useMemo(() => {
        if (!selectedOrder) return []

        const markerScale = getPickMarkerScale(relativeZoom)
        const markerRadius = (46 / 220) * (2.93 * markerScale)
        const seen = new Set<string>()

        return selectedOrder.stops.flatMap((stop) => {
            const binCode = stop.binCode.trim()

            if (seen.has(binCode)) return []
            seen.add(binCode)

            const bin = binBoxes.get(binCode)
            if (!bin) return []

            const rackTop = rackTopById.get(
                bin.id.replace(/-\d+-\d+$/, ''),
            )

            if (rackTop === undefined) return []

            const markerY = rackTop + 5.5
            const branchY = markerY - markerRadius - 1.5
            const markerX =
                bin.position[0] + (markerOffsetsByBin.get(binCode) ?? 0)

            const [binX, binY, binZ] = bin.position
            const binTop = binY + bin.size[1] / 2

            const points: [number, number, number][] = [
                [markerX, markerY - markerRadius, binZ],
                [markerX, branchY, binZ],
                [binX, branchY, binZ],
                [binX, binTop, binZ],
            ]

            return [{ binCode, points }]
        })
    }, [
        selectedOrder,
        binBoxes,
        rackTopById,
        markerOffsetsByBin,
        relativeZoom,
    ])

    // Determine which IDs are picked at the current detail level.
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
    }, [
        selectedOrder,
        detail,
        selectedRackIds,
        selectedLevelIds,
        selectedBinIds,
    ])

    // External marker colours.
    const markerTones = useMemo(() => {
        const tones = new Map<string, 'from' | 'to'>()

        for (const marker of markers) {
            tones.set(
                marker.binCode.trim(),
                marker.tone === 'from' ? 'from' : 'to',
            )
        }

        return tones
    }, [markers])

    // Resolve external markers to actual warehouse bins.
    const placedMarkers = useMemo(
        () =>
            markers.flatMap((marker) => {
                const box = binBoxes.get(marker.binCode.trim())
                return box ? [{ ...marker, box }] : []
            }),
        [markers, binBoxes],
    )

    // Switching detail views can unmount a hovered box without pointer-out.
    const hover = pointer?.view === view ? pointer : null

    const onHover = useCallback(
        (box: Box | null, event?: ThreeEvent<PointerEvent>) => {
            setPointer(
                box && event
                    ? {
                        box,
                        view,
                        x: event.nativeEvent.offsetX,
                        y: event.nativeEvent.offsetY,
                    }
                    : null,
            )
        },
        [view],
    )

    // Colour priority:
    // 1. External from/to markers.
    // 2. Selected order locations.
    // 3. Normal warehouse colours, optionally faded.
    const colorOf = useCallback(
        (id: string) => {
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

            const colour = colors?.get(id) ?? NEUTRAL

            return fade
                ? new Color(colour).lerp(FADE, 0.7)
                : colour
        },
        [
            markerTones,
            detail,
            selectedBinIds,
            selectedLevelIds,
            selectedRackIds,
            colors,
            fade,
        ],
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

                <DetailTracker
                    controlsRef={controlsRef}
                    onChange={setAutoStep}
                />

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

                {markerConnectors.map((connector) => (
                    <PickMarkerConnector
                        key={connector.binCode}
                        points={connector.points}
                    />
                ))}

                {selectedOrder?.stops
                    .filter(
                        (stop, index, stops) =>
                            stops.findIndex(
                                (item) =>
                                    item.binCode.trim() === stop.binCode.trim(),
                            ) === index,
                    )
                    .map((stop, index) => {
                        const binCode = stop.binCode.trim()
                        const bin = binBoxes.get(binCode)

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

                        const productNumbers =
                            productNumbersByBin.get(binCode) ?? []

                        return (
                            <group key={`${binCode}-${index}`}>
                                <PickNumberMarker
                                    position={markerPosition}
                                    numbers={productNumbers}
                                    binCode={binCode}
                                    level={bin.level ?? 0}
                                    quantity={productQuantityByBin.get(binCode) ?? 0}
                                    selected={productNumbers.some((number) =>
                                        selectedPickIndices.includes(number - 1),
                                    )}
                                    relativeZoom={relativeZoom}
                                    onClick={() => {
                                        onSelectPickIndices(
                                            productNumbers.map((number) => number - 1),
                                        )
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
                        if (editing) {
                            onBinClick?.(box.id)
                        } else {
                            setSelected({ id: box.id, detail })
                        }

                        onSelectPickIndices([])
                    }}
                />

                {hover && (
                    <lineSegments
                        geometry={UNIT_EDGES}
                        position={hover.box.position}
                        scale={hover.box.size}
                    >
                        <lineBasicMaterial
                            color="#0b1020"
                            depthTest={false}
                        />
                    </lineSegments>
                )}

                <OverlayTracker onFrame={overlayRef.onFrame} />
            </Canvas>

            {mapLayers.rackLabels && (
                <RowLabels
                    labels={warehouse.rowLabels}
                    elements={labelElements}
                />
            )}

            <DetailSwitch
                mode={mode}
                detail={detail}
                onChange={setMode}
            />

            <ZoomControls controlsRef={controlsRef} />

            {selected && !editing && (
                <LocationPopup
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

            <BinOverlay
                overlay={overlayRef}
                markers={placedMarkers}
            />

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
