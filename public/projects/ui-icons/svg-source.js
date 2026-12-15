// Figma supplies a few rotated or tightly cropped layers. In standalone
// exports an outer SVG carries the placement normally provided by the page.
// Keep the original vector, including filters and its own dimensions, intact.
function standaloneSVG(source, icon, size) {
  const root = source.match(/^<svg\b[^>]*>/)?.[0]
  const width = Number(root?.match(/\bwidth="([\d.]+)"/)?.[1])
  const height = Number(root?.match(/\bheight="([\d.]+)"/)?.[1])
  if (!width || !height || !source.trimEnd().endsWith('</svg>')) throw new Error('Invalid SVG')
  if (!icon.rotate && !icon.offset && width === size && height === size) return source
  const [x, y] = icon.offset || [(size - width) / 2, (size - height) / 2]
  const transform = icon.rotate
    ? `rotate(${icon.rotate} ${size / 2} ${size / 2})`
    : `translate(${Number(x.toFixed(5))} ${Number(y.toFixed(5))})`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<g transform="${transform}">
${source}</g>
</svg>\n`
}
