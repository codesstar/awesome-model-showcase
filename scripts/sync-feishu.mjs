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

function lark(args) {
  const output = execFileSync('lark-cli', [...args, '--as', 'bot'], { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const result = JSON.parse(output)
  if (!result.ok) throw new Error(output)
  return result
}

// lark-cli only reads @files relative to the working directory.
const first = `@./${files[0]}`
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
  lark(['docs', '+update', '--api-version', 'v2', '--doc', site.feishu_doc, '--command', 'append', '--content', `@./${file}`])
  process.stdout.write('.')
}
console.log(`\nsynced ${files.length} chunks`)
