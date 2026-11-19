const fs = require('node:fs')
const path = require('node:path')

const root = fs.realpathSync(path.join(__dirname, '..'))
const dist = path.join(root, 'dist')
const output = path.join(dist, 'vercel')

fs.mkdirSync(dist, { recursive: true })
if (fs.realpathSync(dist) !== dist || (fs.existsSync(output) && fs.realpathSync(output) !== output)) {
  throw new Error('The Vercel output must be inside the project.')
}
fs.rmSync(output, { recursive: true, force: true })
fs.mkdirSync(output)

// Publish only the static application and its assets.
for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
  if (entry.isFile() && /\.(html|css|js)$/.test(entry.name) && entry.name !== 'server.js') {
    fs.copyFileSync(path.join(root, entry.name), path.join(output, entry.name))
  }
}
fs.cpSync(path.join(root, 'assets'), path.join(output, 'assets'), { recursive: true })
