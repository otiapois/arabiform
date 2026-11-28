import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { normalizeBasePath } from '../src/core/ux/base-path.mjs'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const base = normalizeBasePath(process.env.VITE_BASE)
const [pattern, ...headerLines] = (await readFile(join(dist, '_headers'), 'utf8')).trim().split(/\r?\n/)
if (pattern !== '/*') throw new Error('The first _headers rule must apply to every route')

const headers = Object.fromEntries(headerLines.map((line) => {
  const colon = line.indexOf(':')
  return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()]
}))

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

async function sendFile(request, response, file, status) {
  const bytes = await readFile(file)
  response.writeHead(status, {
    ...headers,
    'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream',
    'Content-Length': bytes.length,
  }).end(request.method === 'HEAD' ? undefined : bytes)
}

async function respond(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, headers).end()
    return
  }

  let mounted = false
  try {
    const url = new URL(request.url, 'http://127.0.0.1')
    if (base !== '/' && url.pathname === base.slice(0, -1)) {
      response.writeHead(301, { ...headers, Location: base + url.search }).end()
      return
    }
    if (!url.pathname.startsWith(base)) {
      response.writeHead(404, headers).end()
      return
    }
    mounted = base !== '/'
    const pathname = decodeURIComponent(url.pathname.slice(base.length - 1))
    // Mirror the exact Arabic shortcuts in public/_redirects.
    if (pathname === '/ar' || pathname === '/ar/') {
      response.writeHead(301, { ...headers, Location: base + 'ar/pdf-mail-merge' + (mounted ? '/' : '') }).end()
      return
    }

    const target = resolve(dist, `.${pathname}`)
    const localPath = relative(dist, target)
    if (localPath.startsWith('..') || isAbsolute(localPath) ||
        ['_headers', '_redirects'].includes(localPath.toLowerCase())) {
      response.writeHead(404, headers).end()
      return
    }

    const file = (await stat(target)).isDirectory() ? join(target, 'index.html') : target
    await sendFile(request, response, file, file === join(dist, '404.html') ? 404 : 200)
  } catch (error) {
    const status = error instanceof URIError ? 400
      : error.code === 'ENOENT' || error.code === 'ENOTDIR' ? 404 : 500
    if (status === 404 && mounted && request.headers.accept?.includes('text/html')) {
      await sendFile(request, response, join(dist, '404.html'), 404).catch(() => response.writeHead(404, headers).end())
    } else {
      response.writeHead(status, headers).end()
    }
  }
}

export function startPreview(port = 4173) {
  const server = createServer(respond)
  return new Promise((listening, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject)
      listening(server)
    })
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] ?? 4173)
  await startPreview(port)
  console.log(`ArabiForm preview: http://127.0.0.1:${port}${base}`)
}
