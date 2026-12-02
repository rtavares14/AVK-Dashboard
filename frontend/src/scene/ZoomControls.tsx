import type { RefObject } from 'react'
import { OrthographicCamera } from 'three'
import type { MapControls } from 'three/examples/jsm/controls/MapControls.js'
import { resetView } from './CameraController.tsx'

const BUTTON =
  'grid size-10 place-items-center text-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600'

function zoom(controls: MapControls | null, factor: number) {
  if (!controls) return
  const camera = controls.object
  if (!(camera instanceof OrthographicCamera)) return
  camera.zoom = Math.min(
    controls.maxZoom,
    Math.max(controls.minZoom, camera.zoom * factor),
  )
  camera.updateProjectionMatrix()
  controls.update()
  // update() only reports zoom it changed itself, so trigger the redraw for this one
  controls.dispatchEvent({ type: 'change' })
}

export function ZoomControls({
  controlsRef,
}: {
  controlsRef: RefObject<MapControls | null>
}) {
  return (
    <div className="absolute top-3 right-3 flex flex-col divide-y divide-slate-200 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <button
        type="button"
        aria-label="Zoom in"
        title="Zoom in"
        onClick={() => zoom(controlsRef.current, 1.4)}
        className={BUTTON}
      >
        +
      </button>
      <button
        type="button"
        aria-label="Zoom out"
        title="Zoom out"
        onClick={() => zoom(controlsRef.current, 1 / 1.4)}
        className={BUTTON}
      >
        −
      </button>
      <button
        type="button"
        aria-label="Reset view"
        title="Reset view"
        onClick={() => resetView(controlsRef.current)}
        className={BUTTON}
      >
        ↺
      </button>
    </div>
  )
}
