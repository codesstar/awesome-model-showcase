// Shared helpers: catalog loading, works loading, formatting and UI strings.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const CATEGORIES = ['game', '3d', 'web', 'animation', 'video']

export const STRINGS = {
  en: {
    tagline: 'Things built with the newest AI models that you can actually open — organized by vendor and model.',
    intro: (works, models) => `${works} works across ${models} models, each with a GIF preview and creator credit. Updated as new models ship.`,
    index: 'Index',
    vendor: 'Vendor', model: 'Model', released: 'Released', works: 'Works', status: 'Status',
    collecting: 'Collecting', live: 'Live',
    popular: 'Most popular', latest: 'Latest',
    latestNote: 'Works added in the last 3 days, sorted by likes.',
    viewAll: n => `View all ${n} →`,
    modelHeading: (m, n) => `${m.name} · ${n} works${m.status === 'unofficial' ? ' · not officially released' : m.released ? ` · released ${m.released}` : ''}`,
    unofficial: 'Not officially released',
    unofficialNote: name => `⚠️ ${name} has not been officially released. Some users report being routed to it, and every entry here is the creator's own claim. We check that the links open, but cannot verify which model is behind them.`,
    comingSoon: names => `Collecting: ${names}`,
    video: '▶ video', source: 'source',
    categories: { game: '🎮 Games', '3d': '🌍 3D Worlds & Scenes', web: '🧰 Web & Tools', animation: '🎬 Animation & Films (with source)', video: '📺 Video-only Demos' },
    contribute: 'Contribute',
    contributeBody: 'Found something missing? Open an [Issue](../../issues/new/choose) or a PR with the work link and the original post. The work must open directly and the creator must say which model they used. See [CONTRIBUTING.md](CONTRIBUTING.md).',
    disclaimer: 'Disclaimer',
    disclaimerBody: 'All works belong to their creators. This list only indexes them with a few-second low-res GIF preview; full videos stay on the original posts. Creators can ask for removal via an Issue. Not affiliated with any model vendor.',
    credits: 'Credits',
    creditsBody: upstreams => `Entries for some models were seeded from ${upstreams} (CC0 1.0). Thank you.`,
    license: 'License', licenseBody: '[CC0 1.0](LICENSE) for the list itself.',
    maintained: (name, url) => `Maintained by [${name}](${url}).`,
    feishu: 'Feishu doc (Chinese)',
    backHome: '← Back to all models',
  },
  zh: {
    tagline: '用最新 AI 模型做出来、能直接打开的作品，按厂商和模型分类整理。',
    intro: (works, models) => `共收录 ${works} 个作品，覆盖 ${models} 个模型，每个作品都附动图预览和作者署名。有新模型发布就更新。`,
    index: '目录',
    vendor: '厂商', model: '模型', released: '发布', works: '作品', status: '状态',
    collecting: '收录中', live: '已上线',
    popular: '最受欢迎', latest: '最新',
    latestNote: '过去 3 天新收录的作品，按点赞排序。',
    viewAll: n => `查看全部 ${n} 个 →`,
    modelHeading: (m, n) => `${m.name} · ${n} 个作品${m.status === 'unofficial' ? ' · 未官方发布' : m.released ? ` · ${m.released} 发布` : ''}`,
    unofficial: '未官方发布',
    unofficialNote: name => `⚠️ ${name} 还没有正式发布，有部分用户说自己被灰度路由到了它。这里每一条都是作者自己说用它做的；我们只核实链接能打开，没法核实背后到底是哪个模型。`,
    comingSoon: names => `收录中：${names}`,
    video: '▶ 视频', source: '源码',
    categories: { game: '🎮 游戏', '3d': '🌍 3D 世界与场景', web: '🧰 网页与工具', animation: '🎬 动画与短片（附源码）', video: '📺 只有视频' },
    contribute: '投稿',
    contributeBody: '发现漏掉的作品？开一个 [Issue](../../issues/new/choose) 或 PR，附上作品链接和原帖链接即可。要求：作品链接能直接打开，作者说明了用的是哪个模型。详见 [CONTRIBUTING.md](CONTRIBUTING.md)。',
    disclaimer: '免责声明',
    disclaimerBody: '所有作品版权归原作者所有。本仓库只做索引，只放几秒的低清动图预览，完整视频请看原帖。作者如希望撤下，请开 Issue。本项目与各模型厂商无关。',
    credits: '致谢',
    creditsBody: upstreams => `部分模型的初始条目来自 ${upstreams}（CC0 1.0），感谢原作者。`,
    license: 'License', licenseBody: '[CC0 1.0](LICENSE)：清单本身放弃全部权利，随意使用。',
    maintained: (name, url) => `由 [${name}](${url}) 团队维护。`,
    feishu: '飞书版',
    backHome: '← 返回全部模型',
  },
}

export async function loadCatalog() {
  const catalog = JSON.parse(await readFile(path.join(ROOT, 'data/models.json'), 'utf8'))
  const site = JSON.parse(await readFile(path.join(ROOT, 'data/site.json'), 'utf8'))
  const findModel = id => {
    for (const vendor of catalog.vendors) {
      const model = vendor.models.find(m => m.id === id)
      if (model) return { vendor, model }
    }
    throw new Error(`Unknown model ${id}`)
  }
  return { catalog, site, findModel }
}

export async function loadWorks(vendor, model) {
  try {
    return JSON.parse(await readFile(path.join(ROOT, 'data/works', vendor.id, `${model.id}.json`), 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

export const byLikes = (a, b) => (b.likes ?? 0) - (a.likes ?? 0)

export function formatLikes(n) {
  if (n == null) return ''
  if (n >= 1000) return `${Math.floor(n / 100) / 10}k`
  return String(n)
}

export const workUrl = work => work.url || work.post

export function escapeHtml(text = '') {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export const title = (work, lang) => (lang === 'zh' && work.title_zh) || work.title
export const description = (work, lang) => (lang === 'zh' && work.description_zh) || work.description || ''

export function beijingToday() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10)
}

export const modelPagePath = (vendor, model, lang) => `models/${vendor.id}/${model.id}${lang === 'zh' ? '.zh-CN' : ''}.md`
