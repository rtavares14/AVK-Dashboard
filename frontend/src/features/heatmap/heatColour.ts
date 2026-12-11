import type { Heatmap } from '../../services/heatmapService.ts'

// Yellow turning orange and then dark red up to the high threshold, and
// see-through below the medium threshold, so the colour fades out with the
// heat around a route. Hotter is also darker, so it reads without colour vision.
export function heatColour(
  heat: number,
  { mediumFrom, highFrom }: Heatmap['levels'],
) {
  const hot = Math.min(heat / highFrom, 1)
  // With a medium threshold of 0 there is no low traffic to fade out
  const opacity = mediumFrom > 0 ? Math.min(heat / mediumFrom, 1) : 1
  return `hsl(${50 - 50 * hot} 95% ${62 - 20 * hot}% / ${opacity})`
}
