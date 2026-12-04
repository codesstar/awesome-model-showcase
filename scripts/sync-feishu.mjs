// Push out/feishu/*.xml to the Feishu doc with lark-cli (bot identity).
// First run creates the doc and records its URL in data/site.json; later runs overwrite it.
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { ROOT } from './lib.mjs'

const dir = path.join(ROOT, 'out/feishu')
const files = (await readdir(dir)).filter(f => f.endsWith('.xml')).sort()
if (!files.length) throw new Error('Run node scripts/build-feishu.mjs first')

const sitePath = path.join(ROOT, 'data/site.json')
const site = JSON.parse(await readFile(sitePath, 'utf8'))

// The local Clash setup sends everything through a residential exit that can't reach Feishu.
// Its 127.0.0.1:7896 listener goes DIRECT, so lark-cli is pointed there (override with LARK_PROXY).
const proxy = process.env.LARK_PROXY ?? 'http://127.0.0.1:7896'
const env = { ...process.env, HTTPS_PROXY: proxy, HTTP_PROXY: proxy, https_proxy: proxy, http_proxy: proxy, ALL_PROXY: '', all_proxy: '' }

// lark-cli reads @files (chunks and local images) relative to its working directory, so it runs from the repo root.
// An image that fails to upload still leaves the text in place (data.result === 'success'); those are counted, not fatal.
let imageFailures = 0
// site.feishu_profile picks the lark-cli profile (app) the doc belongs to.
const profileArgs = site.feishu_profile ? ['--profile', site.feishu_profile] : []
function lark(args) {
  let output
  try {
    output = execFileSync('lark-cli', [...args, '--as', 'bot', ...profileArgs], { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  } catch (error) {
    output = error.stdout
  }
  const result = JSON.parse(output.slice(output.indexOf('{')))
  imageFailures += (result.data?.local_resource_failures || []).length
  if (!result.ok && result.data?.result !== 'success') throw new Error(output)
  return result
}

const chunkArg = file => `@./out/feishu/${file}`
const first = chunkArg(files[0])
if (!site.feishu_doc) {
  const { data } = lark(['docs', '+create', '--api-version', 'v2', '--content', first])
  site.feishu_doc = data.document.document_id
  site.feishu_url = data.document.url
  await writeFile(sitePath, JSON.stringify(site, null, 2) + '\n')
  console.log(`created ${site.feishu_url}`)
} else {
  lark(['docs', '+update', '--api-version', 'v2', '--doc', site.feishu_doc, '--command', 'overwrite', '--content', first])
  console.log(`overwrote ${site.feishu_url}`)
}
for (const file of files.slice(1)) {
  lark(['docs', '+update', '--api-version', 'v2', '--doc', site.feishu_doc, '--command', 'append', '--content', chunkArg(file)])
  process.stdout.write('.')
}
console.log(`\nsynced ${files.length} chunks${imageFailures ? `, ${imageFailures} images failed to upload (check the app's drive scopes)` : ''}`)
