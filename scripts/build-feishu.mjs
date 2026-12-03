// Generate the Feishu (Lark) doc version of the list as XML chunks in out/feishu/.
// Chunk 000 creates/overwrites the doc, the rest are appended in order by scripts/sync-feishu.mjs.
import { writeFile, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import {
  ROOT, CATEGORIES, STRINGS, loadCatalog, loadWorks, byLikes, formatLikes, workUrl,
  escapeHtml, title, description, beijingToday,
} from './lib.mjs'

const MAX_ITEMS_PER_CHUNK = 80
const MAX_CHUNK_BYTES = 30000
const today = process.env.BUILD_DATE || beijingToday()
const s = STRINGS.zh
const { catalog, site } = await loadCatalog()

for (const vendor of catalog.vendors) {
  for (const model of vendor.models) model.works = await loadWorks(vendor, model)
}
const liveModels = catalog.vendors.flatMap(v => v.models).filter(m => m.works.length)
const total = liveModels.reduce((n, m) => n + m.works.length, 0)
const repoUrl = `https://github.com/${site.repo}`
const rawBase = `https://raw.githubusercontent.com/${site.repo}/${site.branch}/`

// Feishu fetches images by URL, so a preview needs a public address: our own repo once it's public, the upstream copy until then.
const previewUrl = work => (site.public && work.preview ? rawBase + work.preview : work.preview_upstream)
// Local GIFs are uploaded straight from the repo (lark-cli runs from ROOT), so Feishu never has to reach GitHub.
const localPreview = work => work.preview && !/^https?:/.test(work.preview)
const x = escapeHtml

// Content is collected as parts, then packed into as few lark-cli calls as possible.
const parts = []
let current = []
const flush = () => { if (current.length) parts.push(current.join('\n')); current = [] }

current.push(`<title>${x(site.title_zh)}（${x(site.title)}）</title>`)
current.push(`<callout emoji="💡" background-color="light-blue" border-color="blue"><p>${x(s.tagline)}共收录 <b>${total}</b> 个作品，覆盖 <b>${liveModels.length}</b> 个模型。</p><p>本文档和 GitHub 仓库 <a href="${repoUrl}">${x(site.repo)}</a> 由同一份数据生成，内容一致。最近更新：${today}（北京时间）。</p></callout>`)
current.push(`<h1>📑 ${s.index}</h1>`)
current.push('<table><thead><tr>' + [s.vendor, s.model, s.released, s.works].map(h => `<th background-color="light-gray">${h}</th>`).join('') + '</tr></thead><tbody>')
for (const vendor of catalog.vendors) {
  for (const model of vendor.models) {
    current.push(`<tr><td>${x(vendor.name_zh)}</td><td>${x(model.name)}</td><td>${model.status === 'unofficial' ? `⚠️ ${s.unofficial}` : model.released || '—'}</td><td>${model.works.length || s.collecting}</td></tr>`)
  }
}
current.push('</tbody></table>')
flush()

for (const vendor of catalog.vendors) {
  current.push('<hr/>', `<h1>${x(vendor.name_zh)}</h1>`)
  const planned = vendor.models.filter(m => !m.works.length)
  for (const model of vendor.models.filter(m => m.works.length)) {
    const works = [...model.works].sort(byLikes)
    current.push(`<h2>${x(s.modelHeading(model, works.length))}</h2>`)
    if (model.status === 'unofficial') current.push(`<callout emoji="⚠️" background-color="light-yellow" border-color="yellow"><p>${x(s.unofficialNote(model.name).replace(/^⚠️ /, ''))}</p></callout>`)
    current.push(`<h3>🔥 ${s.popular}</h3>`)
    for (let i = 0; i < 6; i += 3) {
      const row = works.slice(i, i + 3)
      if (!row.length) break
      current.push('<grid>' + row.map(w => {
        const img = localPreview(w) ? `<img path="@./${x(w.preview)}"/>` : previewUrl(w) ? `<img href="${x(previewUrl(w))}"/>` : ''
        return `<column width-ratio="${(1 / row.length).toFixed(4)}">${img}<p><a href="${x(workUrl(w))}"><b>${x(title(w, 'zh'))}</b></a></p><p>@${x(w.author)} · ♥ ${formatLikes(w.likes)}</p></column>`
      }).join('') + '</grid>')
    }
    flush()
    for (const category of CATEGORIES) {
      const list = works.filter(w => w.category === category)
      if (!list.length) continue
      for (let i = 0; i < list.length; i += MAX_ITEMS_PER_CHUNK) {
        if (i === 0) current.push(`<h3>${s.categories[category]}（${list.length}）</h3>`)
        current.push('<ul>' + list.slice(i, i + MAX_ITEMS_PER_CHUNK).map(w => {
          const post = w.url ? ` · <a href="${x(w.post)}">原帖</a>` : ''
          return `<li><a href="${x(workUrl(w))}">${x(title(w, 'zh'))}</a> · @${x(w.author)} · ♥ ${formatLikes(w.likes)} — ${x(description(w, 'zh'))}${post}</li>`
        }).join('') + '</ul>')
        flush()
      }
    }
  }
  if (planned.length) {
    current.push(`<callout emoji="📌" background-color="light-gray"><p>${x(s.comingSoon(planned.map(m => m.name).join('、')))}</p></callout>`)
    flush()
  }
}
current.push('<hr/>', `<h1>${s.disclaimer}</h1>`, `<p>${x(s.disclaimerBody)}</p>`)
const upstreams = [...new Set(liveModels.map(m => m.upstream).filter(Boolean))]
if (upstreams.length) current.push(`<p>部分模型的初始条目来自 ${upstreams.map(u => `<a href="https://github.com/${u}">${u}</a>`).join('、')}（CC0 1.0），感谢原作者。</p>`)
flush()

// Part 0 (title + index) creates the doc on its own; the rest are appended.
const chunks = [parts[0]]
for (const part of parts.slice(1)) {
  const last = chunks.length - 1
  if (last > 0 && Buffer.byteLength(chunks[last]) + Buffer.byteLength(part) <= MAX_CHUNK_BYTES) chunks[last] += '\n' + part
  else chunks.push(part)
}

const dir = path.join(ROOT, 'out/feishu')
await rm(dir, { recursive: true, force: true })
await mkdir(dir, { recursive: true })
for (const [i, chunk] of chunks.entries()) await writeFile(path.join(dir, `${String(i).padStart(3, '0')}.xml`), chunk)
console.log(`feishu: ${chunks.length} chunks, ${total} works -> out/feishu/`)
