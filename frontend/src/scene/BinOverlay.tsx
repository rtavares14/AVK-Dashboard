import { useCallback, useLayoutEffect, useRef } from 'react'
import { useFrame, type RootState } from '@react-three/fiber'
import { Vector3 } from 'three'
import type { Box, Vec3 } from './floorPlan.ts'

export type MarkerTone = 'from' | 'to'

export interface BinMarker {
  binCode: string
  label: string
  tone: MarkerTone
}

interface View {
  camera: RootState['camera']
  width: number
  height: number
}

export interface Overlay {
  onFrame: (view: View) => void
  getView: () => View | null
  register: (place: (() => void) | null) => void
}

const point = new Vector3()

const TONES: Record<MarkerTone, string> = {
  from: 'bg-blue-600',
  to: 'bg-emerald-600',
}

export function useOverlay(): Overlay {
  const view = useRef<View | null>(null)
  const place = useRef<(() => void) | null>(null)
  const onFrame = useCallback((next: View) => {
    view.current = next
    place.current?.()
  }, [])
  const getView = useCallback(() => view.current, [])
  const register = useCallback((next: (() => void) | null) => {
    place.current = next
  }, [])
  return { onFrame, getView, register }
}

export function OverlayTracker({ onFrame }: { onFrame: (view: View) => void }) {
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld()
    onFrame({ camera, width: size.width, height: size.height })
  })
  return null
}

function project(view: View, [x, y, z]: Vec3) {
  point.set(x, y, z).project(view.camera)
  return {
    x: ((point.x + 1) / 2) * view.width,
    y: ((1 - point.y) / 2) * view.height,
  }
}

export function BinOverlay({
  overlay,
  markers,
}: {
  overlay: Overlay
  markers: (BinMarker & { box: Box })[]
}) {
  const markerElements = useRef<(HTMLDivElement | null)[]>([])
  const lineElement = useRef<SVGLineElement>(null)

  useLayoutEffect(() => {
    const { getView, register } = overlay
    const place = () => {
      const view = getView()
      if (!view) return
      const centres = markers.map((marker) =>
        project(view, marker.box.position),
      )

      markers.forEach((marker, index) => {
        const element = markerElements.current[index]
        if (!element) return
        const centre = centres[index]
        const x =
          marker.tone === 'from'
            ? centre.x - element.offsetWidth - 10
            : centre.x + 10
        const y = centre.y - element.offsetHeight / 2
        element.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
      })

      const line = lineElement.current
      if (line && centres.length === 2) {
        line.setAttribute('x1', String(centres[0].x))
        line.setAttribute('y1', String(centres[0].y))
        line.setAttribute('x2', String(centres[1].x))
        line.setAttribute('y2', String(centres[1].y))
      }
    }
    register(place)
    place()
    return () => register(null)
  })

  return (
    <>
      {markers.length === 2 && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          <line
            ref={lineElement}
            stroke="#0f172a"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
        </svg>
      )}
      {markers.map((marker, index) => (
        <div
          key={`${marker.tone}-${marker.binCode}`}
          ref={(element) => {
            markerElements.current[index] = element
          }}
          className={`pointer-events-none absolute top-0 left-0 rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap text-white shadow-md ${TONES[marker.tone]}`}
        >
          {marker.label}
        </div>
      ))}
    </>
  )
}
