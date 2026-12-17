import { useEffect, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrthographicCamera, Vector3 } from 'three'
import { MapControls } from 'three/examples/jsm/controls/MapControls.js'
import { autoDetail, type Detail, type Vec3 } from './floorPlan.ts'

interface Props {
  target: Vec3
  size: { width: number; depth: number }
  controlsRef: RefObject<MapControls | null>
  link?: ViewLink
}

// Views that share one camera: the view under the pointer or focus leads and the others copy it
export interface ViewLink {
  leader: MapControls | null
  /** Each linked view with the function that redraws it */
  views: Map<MapControls, () => void>
}

export function lead(link: ViewLink, controls: MapControls | null) {
  link.leader = controls
}

function follow(from: MapControls, to: MapControls) {
  if (!(from.object instanceof OrthographicCamera)) return
  if (!(to.object instanceof OrthographicCamera)) return
  to.target.copy(from.target)
  to.object.position.copy(from.object.position)
  to.object.zoom = from.object.zoom
  to.object.updateProjectionMatrix()
}

const ISO_DIRECTION: Vec3 = [-1, 0.9, 1]

// Floor seen from a 45 degrees corner
function fitZoom(viewWidth: number, viewHeight: number, span: number) {
  return Math.min(viewWidth / (0.75 * span), viewHeight / (0.46 * span))
}

export function CameraController({ target, size, controlsRef, link }: Props) {
  const get = useThree((state) => state.get)
  const invalidate = useThree((state) => state.invalidate)
  const viewWidth = useThree((state) => state.size.width)
  const viewHeight = useThree((state) => state.size.height)
  const [tx, ty, tz] = target
  const span = size.width + size.depth

  useEffect(() => {
    const { camera, gl, size: view } = get()
    camera.zoom = fitZoom(view.width, view.height, span)
    camera.position
      .set(tx, ty, tz)
      .addScaledVector(new Vector3(...ISO_DIRECTION), 80)
    camera.updateProjectionMatrix()

    const controls = new MapControls(camera, gl.domElement)
    controls.target.set(tx, ty, tz)
    controls.enableDamping = true
    controls.zoomToCursor = true
    // Keep the view tilted between nearly top-down and ~4 degrees above the floor
    controls.minPolarAngle = 0.15
    controls.maxPolarAngle = 1.5
    controls.minZoom = camera.zoom * 0.6
    controls.maxZoom = camera.zoom * 12
    controls.update()
    controls.saveState()
    const redraw = () => {
      invalidate()
      // Only the leader is copied, so a follower updating itself does not echo back
      if (link?.leader !== controls) return
      for (const [other, redrawOther] of link.views) {
        if (other === controls) continue
        follow(controls, other)
        redrawOther()
      }
    }
    controls.addEventListener('change', redraw)
    controlsRef.current = controls
    link?.views.set(controls, invalidate)
    return () => {
      controls.removeEventListener('change', redraw)
      link?.views.delete(controls)
      if (link?.leader === controls) link.leader = null
      controls.dispose()
      controlsRef.current = null
    }
  }, [get, invalidate, tx, ty, tz, span, controlsRef, link])

  // On resize, scale the zoom with the new fit so the view keeps its framing and reset fits again
  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return
    const ratio = fitZoom(viewWidth, viewHeight, span) / controls.zoom0
    if (ratio === 1) return
    const camera = controls.object
    if (!(camera instanceof OrthographicCamera)) return
    camera.zoom *= ratio
    camera.updateProjectionMatrix()
    controls.zoom0 *= ratio
    controls.minZoom *= ratio
    controls.maxZoom *= ratio
    invalidate()
  }, [viewWidth, viewHeight, span, controlsRef, invalidate])

  // Damping keeps easing after the pointer stops, keep drawing until it settles
  useFrame(() => {
    if (controlsRef.current?.update()) invalidate()
  })

  return null
}

// Reports the auto detail level whenever the zoom crosses a threshold.
export function DetailTracker({
  controlsRef,
  onChange,
}: {
  controlsRef: RefObject<MapControls | null>
  onChange: (detail: Detail) => void
}) {
  const camera = useThree((state) => state.camera)
  const last = useRef<Detail | null>(null)
  useFrame(() => {
    const controls = controlsRef.current
    if (!controls) return
    if (!(camera instanceof OrthographicCamera)) return
    const next = autoDetail(camera.zoom / controls.zoom0)
    if (next !== last.current) {
      last.current = next
      onChange(next)
    }
  })
  return null
}

// An undamped update flushes leftover easing first, otherwise the view keeps drifting after reset()
export function resetView(controls: MapControls | null) {
  if (!controls) return
  controls.enableDamping = false
  controls.update()
  controls.reset()
  controls.enableDamping = true
}
