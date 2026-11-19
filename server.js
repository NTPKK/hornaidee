// Local preview only: node server.js. All account/data operations use Supabase + RLS.
const http = require('node:http')
const fs = require('node:fs/promises')
const path = require('node:path')
const root = __dirname
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.sql': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }
const server = http.createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return }
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const segments = pathname.split('/').filter(Boolean)
    if (segments.some(part => part.startsWith('.') || part.includes('\\')) || !['', '.html', '.js', '.css', '.sql', '.svg', '.png', '.jpg', '.webp'].includes(path.extname(pathname))) {
      res.writeHead(404); res.end(); return
    }
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname))
    if (!file.startsWith(root + path.sep)) { res.writeHead(404); res.end(); return }
    const content = await fs.readFile(file)
    res.writeHead(200, { 'Content-Type': (mime[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(req.method === 'HEAD' ? undefined : content)
  } catch { res.writeHead(404); res.end() }
})
if (require.main === module) server.listen(Number(process.env.PORT || 5500), '127.0.0.1', () => console.log('Preview: http://127.0.0.1:' + server.address().port))
module.exports = server
