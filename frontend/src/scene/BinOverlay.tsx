import { useCallback, useLayoutEffect, useRef, type ReactNode } from 'react'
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

const GAP = 14
const EDGE = 8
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

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max))
}

export function BinOverlay({
  overlay,
  markers,
  popup,
}: {
  overlay: Overlay
  markers: (BinMarker & { box: Box })[]
  popup: { box: Box; content: ReactNode } | null
}) {
  const markerElements = useRef<(HTMLDivElement | null)[]>([])
  const lineElement = useRef<SVGLineElement>(null)
  const popupElement = useRef<HTMLDivElement>(null)
  const arrowElement = useRef<HTMLDivElement>(null)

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

      const card = popupElement.current
      const arrow = arrowElement.current
      if (!popup || !card || !arrow) return
      const [x, y, z] = popup.box.position
      const half = popup.box.size[1] / 2
      const bottom = project(view, [x, y - half, z])
      const top = project(view, [x, y + half, z])
      const width = card.offsetWidth
      const height = card.offsetHeight
      const left = clamp(bottom.x - width / 2, EDGE, view.width - width - EDGE)
      const below = bottom.y + GAP + height <= view.height - EDGE
      const cardTop = clamp(
        below ? bottom.y + GAP : top.y - GAP - height,
        EDGE,
        Math.max(EDGE, view.height - height - EDGE),
      )
      card.style.transform = `translate(${Math.round(left)}px, ${Math.round(cardTop)}px)`
      arrow.style.left = `${clamp(bottom.x - left, 18, width - 18) - 6}px`
      arrow.style.top = below ? '-6px' : `${height - 6}px`
      arrow.style.transform = below ? 'rotate(45deg)' : 'rotate(225deg)'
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
      {popup && (
        <div
          ref={popupElement}
          className="absolute top-0 left-0 z-10 w-72 rounded-2xl bg-white text-sm text-slate-900 shadow-xl ring-1 ring-slate-200"
        >
          <div
            ref={arrowElement}
            className="absolute size-3 bg-white ring-1 ring-slate-200 [clip-path:polygon(0_0,100%_0,0_100%)]"
          />
          {popup.content}
        </div>
      )}
    </>
  )
}
