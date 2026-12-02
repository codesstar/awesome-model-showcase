// Import a CC0 list from the fengyiqicoder/awesome-* family into data/works/<vendor>/<model>.json.
// Usage: node scripts/import-upstream.mjs <model-id> <path-to-upstream-clone-or-works.json>
import { readFile, writeFile, mkdir, copyFile, access } from 'node:fs/promises'
import path from 'node:path'
import { loadCatalog, ROOT } from './lib.mjs'

const [modelId, source] = process.argv.slice(2)
if (!modelId || !source) throw new Error('Usage: node scripts/import-upstream.mjs <model-id> <upstream dir | works.json>')

const { findModel } = await loadCatalog()
const { vendor, model } = findModel(modelId)
if (!model.upstream) throw new Error(`${modelId} has no "upstream" in data/models.json`)

const isFile = source.endsWith('.json')
const upstreamDir = isFile ? null : source
const works = JSON.parse(await readFile(isFile ? source : path.join(source, 'data/works.json'), 'utf8'))

const SECTION_TO_CATEGORY = {
  '游戏': 'game',
  '3D 场景': '3d',
  '网页与工具': 'web',
  '视频与动画（附源码）': 'animation',
  'video-only': 'video',
}

const gifDir = path.join(ROOT, 'assets/gifs', model.id)
await mkdir(gifDir, { recursive: true })

const exists = file => access(file).then(() => true, () => false)
let copied = 0
const entries = []
for (const work of works) {
  const category = SECTION_TO_CATEGORY[work.section]
  if (!category) throw new Error(`Unknown section "${work.section}" in entry ${work.id}`)
  let preview = ''
  if (/^https?:\/\//.test(work.preview || '')) {
    preview = work.preview
  } else if (work.preview) {
    const ext = path.extname(work.preview.split('?')[0]) || '.gif'
    preview = `assets/gifs/${model.id}/${String(work.id).padStart(3, '0')}${ext}`
    if (upstreamDir && await exists(path.join(upstreamDir, work.preview))) {
      await copyFile(path.join(upstreamDir, work.preview), path.join(ROOT, preview))
      copied++
    }
  }
  entries.push({
    id: work.id,
    category,
    sub: work.sub || undefined,
    title: work.title,
    title_zh: work.title_zh,
    description: work.description,
    description_zh: work.description_zh,
    author: work.author,
    url: work.url || '',
    extra_links: work.extra_links || [],
    post: work.post,
    likes: work.likes ?? null,
    preview,
    preview_upstream: !work.preview ? '' : /^https?:\/\//.test(work.preview) ? work.preview : `https://raw.githubusercontent.com/${model.upstream}/main/${work.preview}`,
    videos: work.videos || [],
    added: work.added,
    origin: 'community',
    via: model.upstream,
  })
}

const out = path.join(ROOT, 'data/works', vendor.id, `${model.id}.json`)
await mkdir(path.dirname(out), { recursive: true })
await writeFile(out, JSON.stringify(entries, null, 1) + '\n')
console.log(`${model.id}: ${entries.length} entries -> ${path.relative(ROOT, out)}, ${copied} previews copied`)
