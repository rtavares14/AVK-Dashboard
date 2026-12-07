import { useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import type { RowLabel } from './floorPlan.ts'

type Elements = RefObject<(HTMLDivElement | null)[]>

const point = new Vector3()

/** Inside the Canvas: moves each label div onto its 3D anchor every rendered frame. */
export function RowLabelTracker({
  labels,
  elements,
}: {
  labels: RowLabel[]
  elements: Elements
}) {
  useFrame(({ camera, size }) => {
    // The renderer refreshes the camera matrix only when it draws, after this; without it labels trail a frame behind.
    camera.updateMatrixWorld()
    labels.forEach((label, i) => {
      const el = elements.current[i]
      if (!el) return
      point.set(...label.position).project(camera)
      // Whole pixels, so the text does not shimmer between sub-pixel positions
      const x = Math.round(
        ((point.x + 1) / 2) * size.width - el.offsetWidth / 2,
      )
      const y = Math.round(
        ((1 - point.y) / 2) * size.height - el.offsetHeight / 2,
      )
      el.style.transform = `translate(${x}px, ${y}px)`
    })
  })
  return null
}

export function useLabelElements(): Elements {
  return useRef<(HTMLDivElement | null)[]>([])
}

/** Outside the Canvas: the label chips themselves, positioned by RowLabelTracker. */
export function RowLabels({
  labels,
  elements,
}: {
  labels: RowLabel[]
  elements: Elements
}) {
  return labels.map((label, i) => (
    <div
      key={label.text}
      ref={(el) => {
        elements.current[i] = el
      }}
      className="pointer-events-none absolute top-0 left-0 rounded-md bg-slate-900 px-2 py-1 text-xs font-semibold whitespace-nowrap text-white shadow-md"
    >
      {label.text}
    </div>
  ))
}
