// Generate README.md, README.zh-CN.md and models/<vendor>/<model>(.zh-CN).md from data/.
// Usage: node scripts/build.mjs   (BUILD_DATE=YYYY-MM-DD overrides "today", Beijing time)
import { writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import {
  ROOT, CATEGORIES, STRINGS, loadCatalog, loadWorks, byLikes, formatLikes, workUrl,
  escapeHtml, title, description, beijingToday, modelPagePath,
} from './lib.mjs'

const today = process.env.BUILD_DATE || beijingToday()
const { catalog, site } = await loadCatalog()

for (const vendor of catalog.vendors) {
  for (const model of vendor.models) model.works = (await loadWorks(vendor, model)).map(w => ({ ...w, model, vendor }))
}
const liveModels = catalog.vendors.flatMap(v => v.models).filter(m => m.works.length)
const allWorks = liveModels.flatMap(m => m.works)

function extraLinks(work) {
  return (work.extra_links || []).map(link => {
    const i = link.lastIndexOf(' ')
    return i > 0 ? { label: link.slice(0, i), url: link.slice(i + 1) } : { label: link, url: link }
  })
}

// PREVIEW_SOURCE=upstream points previews at the upstream lists' public copies (used while our own GIFs are still uploading).
function previewSrc(work, prefix) {
  if (process.env.PREVIEW_SOURCE === 'upstream' && work.preview_upstream) return work.preview_upstream
  return /^https?:/.test(work.preview) ? work.preview : prefix + work.preview
}

function card(work, lang, prefix, showModel) {
  const s = STRINGS[lang]
  const url = workUrl(work)
  const name = escapeHtml(title(work, lang))
  const meta = [
    showModel ? escapeHtml(work.model.name) + (work.model.status === 'unofficial' ? (lang === 'zh' ? `（⚠️ ${s.unofficial}）` : ` (⚠️ ${s.unofficial})`) : '') : '',
    `<a href="https://x.com/${work.author}">@${work.author}</a>`,
    work.likes != null ? `♥ ${formatLikes(work.likes)}` : '',
    work.url ? `<a href="${work.post}">${s.video}</a>` : '',
  ].filter(Boolean).join(' · ')
  const links = extraLinks(work).map(l => `<a href="${l.url}">${escapeHtml(l.label)}</a>`).join(' · ')
  return [
    '<td width="33%" valign="top">',
    work.preview ? `<a href="${url}"><img src="${previewSrc(work, prefix)}" width="100%" alt="${name}"></a><br>` : '',
    `<b><a href="${url}">${name}</a></b><br>`,
    `<sub>${meta}</sub><br>`,
    `<sub>${escapeHtml(description(work, lang))}</sub>`,
    links ? `<br><sub>${links}</sub>` : '',
    '</td>',
  ].filter(Boolean).join('\n')
}

function grid(works, lang, prefix, showModel = false) {
  if (!works.length) return ''
  const rows = []
  for (let i = 0; i < works.length; i += 3) {
    rows.push(`<tr>\n${works.slice(i, i + 3).map(w => card(w, lang, prefix, showModel)).join('\n')}\n</tr>`)
  }
  return `<table>\n${rows.join('\n')}\n</table>`
}

const readmeName = lang => (lang === 'zh' ? 'README.zh-CN.md' : 'README.md')
const langSwitch = lang => lang === 'zh'
  ? '[English](README.md) · **简体中文**'
  : '**English** · [简体中文](README.zh-CN.md)'
const badge = (label, value, color) => `![${label}](https://img.shields.io/badge/${encodeURIComponent(label)}-${encodeURIComponent(String(value).replace(/-/g, '--'))}-${color})`

function readme(lang) {
  const s = STRINGS[lang]
  const out = []
  out.push('<div align="center">', '', `<h1>${lang === 'zh' ? site.title_zh : site.title}</h1>`, '', `<h3>${s.tagline}</h3>`, '')
  out.push([
    '[![Awesome](https://awesome.re/badge.svg)](https://awesome.re)',
    badge(s.works, allWorks.length, '6b4eff'),
    badge(s.model, liveModels.length, 'ff7a59'),
    badge(lang === 'zh' ? '更新' : 'updated', today, '2ea44f'),
    '[![License: CC0-1.0](https://img.shields.io/badge/License-CC0_1.0-lightgrey.svg)](LICENSE)',
  ].join('\n'), '')
  out.push(langSwitch(lang), '')
  // Only link the Feishu doc once it is shared publicly; until then only the bot can open it.
  if (site.feishu_url && site.feishu_shared) out.push(`**📄 ${s.feishu}：[${site.title_zh}](${site.feishu_url})**`, '')
  out.push('</div>', '', s.intro(allWorks.length, liveModels.length), '')

  out.push(`## 📑 ${s.index}`, '', `| ${s.vendor} | ${s.model} | ${s.released} | ${s.works} |`, '|---|---|---|---|')
  for (const vendor of catalog.vendors) {
    vendor.models.forEach((model, i) => {
      const vendorCell = i === 0 ? `**${lang === 'zh' ? vendor.name_zh : vendor.name}**` : ''
      const modelCell = model.works.length ? `[${model.name}](#${model.id.replace(/\./g, '')})` : model.name
      const count = model.works.length || s.collecting
      out.push(`| ${vendorCell} | ${modelCell} | ${model.status === 'unofficial' ? `⚠️ ${s.unofficial}` : model.released || '—'} | ${count} |`)
    })
  }
  out.push('')

  out.push(`## 🔥 ${s.popular}`, '', grid([...allWorks].sort(byLikes).slice(0, 6), lang, '', true), '')
  const cutoff = new Date(new Date(`${today}T00:00:00+08:00`).getTime() - 2 * 86400000).toISOString().slice(0, 10)
  const latest = allWorks.filter(w => w.added >= cutoff).sort(byLikes).slice(0, 6)
  if (latest.length) out.push(`## 🆕 ${s.latest}`, '', s.latestNote, '', grid(latest, lang, '', true), '')

  for (const vendor of catalog.vendors) {
    out.push('---', '', `## ${lang === 'zh' ? vendor.name_zh : vendor.name}`, '')
    const planned = vendor.models.filter(m => !m.works.length)
    for (const model of vendor.models.filter(m => m.works.length)) {
      out.push(`<a id="${model.id.replace(/\./g, '')}"></a>`, '', `### ${s.modelHeading(model, model.works.length)}`, '')
      if (model.status === 'unofficial') out.push(`> ${s.unofficialNote(model.name)}`, '')
      out.push(grid([...model.works].sort(byLikes).slice(0, 6), lang, ''), '')
      out.push(`<p align="center"><b><a href="${modelPagePath(vendor, model, lang)}">${s.viewAll(model.works.length)}</a></b></p>`, '')
    }
    if (planned.length) out.push(`> ${s.comingSoon(planned.map(m => m.name).join(lang === 'zh' ? '、' : ', '))}`, '')
  }

  const upstreams = [...new Set(liveModels.map(m => m.upstream).filter(Boolean))]
  out.push('---', '', `## 🤝 ${s.contribute}`, '', s.contributeBody, '')
  out.push(`## ${s.disclaimer}`, '', s.disclaimerBody, '')
  if (upstreams.length) out.push(`## ${s.credits}`, '', s.creditsBody(upstreams.map(u => `[${u}](https://github.com/${u})`).join(lang === 'zh' ? '、' : ', ')), '')
  out.push(`## ${s.license}`, '', s.licenseBody, '', s.maintained(site.maintainer, site.maintainer_url), '')
  return out.join('\n')
}

function modelPage(vendor, model, lang) {
  const s = STRINGS[lang]
  const works = [...model.works].sort(byLikes)
  const groups = CATEGORIES.map(c => [c, works.filter(w => w.category === c)]).filter(([, list]) => list.length)
  const out = []
  out.push('<div align="center">', '', `<h1>${model.name}</h1>`, '', `<h3>${lang === 'zh' ? vendor.name_zh : vendor.name}</h3>`, '', `<p>${s.modelHeading(model, works.length)}</p>`, '', '</div>', '')
  out.push(`[${s.backHome}](../../${readmeName(lang)})`, '')
  if (model.status === 'unofficial') out.push(`> ${s.unofficialNote(model.name)}`, '')
  out.push(groups.map(([c, list]) => `[${s.categories[c]}](#${c}) ${list.length}`).join(' · '), '')
  for (const [c, list] of groups) out.push(`<a id="${c}"></a>`, '', `## ${s.categories[c]}`, '', grid(list, lang, '../../'), '')
  return out.join('\n')
}

for (const lang of ['en', 'zh']) {
  await writeFile(path.join(ROOT, readmeName(lang)), readme(lang))
  for (const vendor of catalog.vendors) {
    for (const model of vendor.models.filter(m => m.works.length)) {
      const file = path.join(ROOT, modelPagePath(vendor, model, lang))
      await mkdir(path.dirname(file), { recursive: true })
      await writeFile(file, modelPage(vendor, model, lang))
    }
  }
}
console.log(`built: ${allWorks.length} works, ${liveModels.length} live models, date ${today}`)
