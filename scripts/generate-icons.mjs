#!/usr/bin/env node
// Rasterizes public/icon.svg into the PNG sizes PWA manifests and iOS need.
// Run with: npm run icons
import { readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import sharp from 'sharp'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const outDir = path.join(root, 'public', 'icons')
mkdirSync(outDir, { recursive: true })

const NATIVE = 128 // matches the viewBox in public/icon.svg

const sourceSvg = readFileSync(path.join(root, 'public', 'icon.svg'), 'utf8')

// Maskable variant: same ball + swoosh, but a full-bleed square background
// instead of a rounded rect, since the OS applies its own mask shape.
// The ball (r=38 of a 128 canvas => ~30% radius from center) already sits
// well inside the 40%-radius "safe zone" Android requires, so no other
// geometry changes are needed.
const maskableSvg = sourceSvg.replace(
  '<rect width="128" height="128" rx="28" fill="#0B0E13"/>',
  '<rect width="128" height="128" fill="#0B0E13"/>',
)

async function render(svg, size, outFile, { flatten = false } = {}) {
  const density = 72 * (size / NATIVE)
  let img = sharp(Buffer.from(svg), { density }).resize(size, size)
  if (flatten) img = img.flatten({ background: '#0B0E13' })
  await img.png().toFile(path.join(outDir, outFile))
  console.log(`wrote public/icons/${outFile} (${size}x${size})`)
}

await render(sourceSvg, 192, 'icon-192.png')
await render(sourceSvg, 512, 'icon-512.png')
await render(maskableSvg, 512, 'maskable-512.png')
// iOS ignores alpha on touch icons and can show black corners; flatten to be safe.
await render(sourceSvg, 180, 'apple-touch-icon.png', { flatten: true })
