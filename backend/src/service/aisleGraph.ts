// The aisles as a network the forklift drives on, and the shortest way
// through it. Metres, top-down; y is the layout z.

export interface Point {
  x: number
  y: number
}

export type Segment = [Point, Point]

// Points closer than this are the same point
const EPSILON = 1e-6

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const pointKey = (point: Point) => `${point.x.toFixed(3)},${point.y.toFixed(3)}`

// Where the point lands along the segment: 0 at its start, 1 at its end
function along(point: Point, [start, end]: Segment) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  return (
    ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx ** 2 + dy ** 2)
  )
}

export function closestPoint(point: Point, segment: Segment): Point {
  const [start, end] = segment
  const t = Math.min(1, Math.max(0, along(point, segment)))
  return {
    x: start.x + t * (end.x - start.x),
    y: start.y + t * (end.y - start.y),
  }
}

function crossing([a, b]: Segment, [c, d]: Segment): Point | null {
  const r = { x: b.x - a.x, y: b.y - a.y }
  const s = { x: d.x - c.x, y: d.y - c.y }
  const denominator = r.x * s.y - r.y * s.x
  if (Math.abs(denominator) < EPSILON) return null
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / denominator
  const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / denominator
  const inside = (value: number) => value > -EPSILON && value < 1 + EPSILON
  return inside(t) && inside(u) ? { x: a.x + t * r.x, y: a.y + t * r.y } : null
}

export type AisleGraph = Map<
  string,
  { point: Point; links: { to: string; lengthM: number }[] }
>

// Aisles are where the forklift can drive. Each aisle is cut at its crossings
// with other aisles and at the given points, and the pieces become the edges.
export function buildAisleGraph(
  aisles: Segment[],
  points: Point[],
): AisleGraph {
  const crossings = aisles.flatMap((first, index) =>
    aisles.slice(index + 1).flatMap((second) => crossing(first, second) ?? []),
  )
  const candidates = [...aisles.flat(), ...crossings, ...points]
  const graph: AisleGraph = new Map()
  const node = (point: Point) => {
    const key = pointKey(point)
    if (!graph.has(key)) graph.set(key, { point, links: [] })
    return graph.get(key)!
  }

  for (const aisle of aisles) {
    const onAisle = candidates
      .filter((point) => distance(point, closestPoint(point, aisle)) < EPSILON)
      .toSorted((a, b) => along(a, aisle) - along(b, aisle))
    for (let index = 1; index < onAisle.length; index++) {
      const [from, to] = [onAisle[index - 1], onAisle[index]]
      if (pointKey(from) === pointKey(to)) continue
      const lengthM = distance(from, to)
      node(from).links.push({ to: pointKey(to), lengthM })
      node(to).links.push({ to: pointKey(from), lengthM })
    }
  }
  return graph
}

// Dijkstra; an order has few stops, so a plain scan for the nearest is enough
export function shortestPath(
  graph: AisleGraph,
  from: Point,
  to: Point,
): Point[] {
  const start = pointKey(from)
  const goal = pointKey(to)
  const lengths = new Map([[start, 0]])
  const previous = new Map<string, string>()
  const open = new Set([start])

  while (open.size > 0) {
    const current = [...open].reduce((a, b) =>
      lengths.get(a)! <= lengths.get(b)! ? a : b,
    )
    if (current === goal) break
    open.delete(current)
    for (const link of graph.get(current)?.links ?? []) {
      const length = lengths.get(current)! + link.lengthM
      if (length < (lengths.get(link.to) ?? Infinity)) {
        lengths.set(link.to, length)
        previous.set(link.to, current)
        open.add(link.to)
      }
    }
  }
  if (!lengths.has(goal)) {
    throw new Error(`No aisle connects ${start} to ${goal}.`)
  }

  const keys = [goal]
  while (keys[0] !== start) keys.unshift(previous.get(keys[0])!)
  return keys.map((key) => graph.get(key)?.point ?? from)
}
