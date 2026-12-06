import sharp from 'sharp'
import fs from 'fs'
import os from 'os'
import path from 'path'
import crypto from 'crypto'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { proto, prepareWAMessageMedia, generateMessageIDV2 } from '@whiskeysockets/baileys'

const run = promisify(execFile)

const nombreBot = () => global.config?.bot?.name || 'CelestBot'
const nombreOwner = () => [].concat(global.config?.owner ?? [])[0]?.name || 'Owner'
const autorConfig = () => global.sticker?.author ?? ''

const cursiva = texto => [...texto.normalize('NFKC')].map(c => {
  const n = c.codePointAt(0)
  if (n >= 65 && n <= 90) return String.fromCodePoint(0x1D468 + n - 65)
  if (n >= 97 && n <= 122) return String.fromCodePoint(0x1D482 + n - 97)
  return c
}).join('')

export const autorSticker = (m, user) => ({
  usuario: (user?.registered && user?.name) || m?.pushName || m?.name || String(m?.sender || '').split('@')[0],
  grupo: m?.isGroup ? m.groupMetadata?.subject : null
})

export function cajaSticker({ usuario, grupo } = {}) {
  const plantilla = global.sticker?.packname
  if (typeof plantilla === 'function') return plantilla({ grupo: grupo || null, usuario: usuario || null, cursiva })
  if (plantilla) return plantilla

  const arriba = []
  if (grupo) arriba.push(`siga no insta${grupo} @lzzin.cyz`)
  if (usuario) arriba.push(` siga no insta${usuario} 👤`)
  const abajo = [` @lzzin.xyz${cursiva(nombreBot())}`, ` 🍀${cursiva(nombreOwner())} Fuck World`]
  return [...arriba, ...(arriba.length ? [''] : []), ...abajo].join('\n')
}

export function addExif(webp, packname = cajaSticker(), author = autorConfig()) {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': crypto.randomUUID(),
    'sticker-pack-name': packname,
    'sticker-pack-publisher': author,
    emojis: ['🤖']
  }), 'utf-8')
  const head = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
    0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00
  ])
  const exif = Buffer.concat([head, json])
  exif.writeUInt32LE(json.length, 14)

  if (webp.toString('ascii', 0, 4) !== 'RIFF' || webp.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('Archivo WebP inválido')
  }

  const chunks = []
  for (let off = 12; off + 8 <= webp.length;) {
    const id = webp.toString('ascii', off, off + 4)
    const size = webp.readUInt32LE(off + 4)
    chunks.push({ id, data: webp.subarray(off + 8, off + 8 + size) })
    off += 8 + size + (size & 1)
  }

  let vp8x = chunks.find(c => c.id === 'VP8X')
  if (!vp8x) {
    const img = chunks.find(c => c.id === 'VP8 ' || c.id === 'VP8L')
    if (!img) throw new Error('WebP sin imagen')
    let w, h, alpha = false
    if (img.id === 'VP8L') {
      const bits = img.data.readUInt32LE(1)
      w = (bits & 0x3fff) + 1
      h = ((bits >> 14) & 0x3fff) + 1
      alpha = !!((bits >> 28) & 1)
    } else {
      w = img.data.readUInt16LE(6) & 0x3fff
      h = img.data.readUInt16LE(8) & 0x3fff
    }
    const data = Buffer.alloc(10)
    data[0] = alpha ? 0x10 : 0
    data.writeUIntLE(w - 1, 4, 3)
    data.writeUIntLE(h - 1, 7, 3)
    vp8x = { id: 'VP8X', data: Buffer.from(data) }
    chunks.unshift(vp8x)
  } else {
    vp8x = { id: 'VP8X', data: Buffer.from(vp8x.data) }
    chunks[chunks.findIndex(c => c.id === 'VP8X')] = vp8x
  }
  vp8x.data[0] |= 0x08

  const all = chunks.filter(c => c.id !== 'EXIF')
  all.push({ id: 'EXIF', data: exif })

  const mk = ({ id, data }) => {
    const b = Buffer.alloc(8 + data.length + (data.length & 1))
    b.write(id, 0, 'ascii')
    b.writeUInt32LE(data.length, 4)
    data.copy(b, 8)
    return b
  }
  const body = Buffer.concat([Buffer.from('WEBP', 'ascii'), ...all.map(mk)])
  const header = Buffer.alloc(8)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(body.length, 4)
  return Buffer.concat([header, body])
}

// Modificado a 'cover' para que llene todo el sticker sin barras/márgenes
const imageToWebp = buf =>
  sharp(buf)
    .resize(512, 512, { fit: 'cover', position: 'center' })
    .webp({ quality: 80 })
    .toBuffer()

// Modificado en FFmpeg: 'increase' + 'crop' para rellenar toda el área del video
async function videoToWebp(buf) {
  const id = crypto.randomUUID()
  const input = path.join(os.tmpdir(), `${id}.mp4`)
  const output = path.join(os.tmpdir(), `${id}.webp`)
  await fs.promises.writeFile(input, buf)

  try {
    let result
    for (const quality of [50, 35, 20]) {
      await run('ffmpeg', [
        '-y', '-i', input, '-t', '10', '-an',
        '-vf', 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512,fps=15,format=yuva420p',
        '-vcodec', 'libwebp', '-loop', '0', '-preset', 'default',
        '-q:v', String(quality), '-compression_level', '6',
        output
      ], { timeout: 60_000 })
      result = await fs.promises.readFile(output)
      if (result.length <= 900_000) break
    }
    return result
  } finally {
    fs.promises.rm(input, { force: true })
    fs.promises.rm(output, { force: true })
  }
}

export async function createSticker(buffer, { isVideo = false, packname, author, usuario, grupo } = {}) {
  const webp = isVideo ? await videoToWebp(buffer) : await imageToWebp(buffer)
  return addExif(webp, packname ?? cajaSticker({ usuario, grupo }), author ?? autorConfig())
}

const escaparXml = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]))

function partir(texto, max) {
  const lineas = []
  for (const parrafo of texto.split(/\r?\n/)) {
    let linea = ''
    for (let palabra of parrafo.split(/\s+/).filter(Boolean)) {
      while (palabra.length > max) {
        if (linea) { lineas.push(linea); linea = '' }
        lineas.push(palabra.slice(0, max))
        palabra = palabra.slice(max)
      }
      if (!linea) linea = palabra
      else if ((linea + ' ' + palabra).length <= max) linea += ' ' + palabra
      else { lineas.push(linea); linea = palabra }
    }
    if (linea) lineas.push(linea)
  }
  return lineas
}

function acomodar(texto) {
  const palabraMasLarga = Math.max(...texto.split(/\s+/).map(p => [...p].length))
  for (let size = 140; size >= 24; size -= 4) {
    const max = Math.max(1, Math.floor(460 / (size * 0.6)))
    if (palabraMasLarga > max && size > 24) continue
    const lineas = partir(texto, max)
    if (lineas.length * size * 1.15 <= 460) return { lineas, size }
  }
  return { lineas: partir(texto, 32).slice(0, 16), size: 24 }
}

function svgTexto({ lineas, size }, color) {
  const alto = size * 1.15
  const y0 = 256 - (alto * lineas.length) / 2 + size * 0.85
  const tspans = lineas.map((l, i) => `<tspan x="256" y="${(y0 + i * alto).toFixed(1)}">${escaparXml(l)}</tspan>`).join('')
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">` +
    `<text text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="${size}" ` +
    `fill="${color}" stroke="#000" stroke-width="${Math.max(3, size / 8).toFixed(1)}" stroke-linejoin="round" paint-order="stroke">` +
    `${tspans}</text></svg>`
  )
}

const coloresAttp = ['#ff3b3b', '#ff9f1a', '#ffe11a', '#3bff5c', '#1ae5ff', '#3b7bff', '#a63bff', '#ff3bd5']

export async function textToSticker(texto, { animado = false, packname, author, usuario, grupo } = {}) {
  const forma = acomodar(texto)
  let webp
  if (animado) {
    const cuadros = await Promise.all(coloresAttp.map(c => sharp(svgTexto(forma, c)).png().toBuffer()))
    webp = await sharp(cuadros, { join: { animated: true } })
      .webp({ loop: 0, delay: cuadros.map(() => 150), quality: 80 })
      .toBuffer()
  } else {
    webp = await sharp(svgTexto(forma, '#ffffff')).webp({ quality: 90 }).toBuffer()
  }
  return addExif(webp, packname ?? cajaSticker({ usuario, grupo }), author ?? autorConfig())
}

export async function bratSticker(texto, { packname, author, usuario, grupo } = {}) {
  const { lineas, size } = acomodar(texto.toLowerCase())
  const alto = size * 1.1
  const y0 = 256 - (alto * lineas.length) / 2 + size * 0.8
  const tspans = lineas.map((l, i) => `<tspan x="30" y="${(y0 + i * alto).toFixed(1)}">${escaparXml(l)}</tspan>`).join('')
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#ffffff"/>` +
    `<text font-family="Arial Narrow, Arial, Helvetica, sans-serif" font-size="${size}" fill="#000000">${tspans}</text></svg>`
  )
  const webp = await sharp(svg).blur(2).webp({ quality: 90 }).toBuffer()
  return addExif(webp, packname ?? cajaSticker({ usuario, grupo }), author ?? autorConfig())
}

export const webpToPng = buffer => sharp(buffer).png().toBuffer()

export async function webpToMp4(buffer) {
  const meta = await sharp(buffer, { animated: true }).metadata()
  const pages = meta.pages || 1
  if (pages < 2) throw new Error('static')

  const delays = meta.delay?.length ? meta.delay : []
  const avg = delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : 100
  const fps = Math.min(30, Math.max(1, Math.round(1000 / (avg || 100))))

  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'webp2mp4-'))
  try {
    for (let i = 0; i < pages; i++) {
      const frame = await sharp(buffer, { page: i }).flatten({ background: '#000000' }).png().toBuffer()
      await fs.promises.writeFile(path.join(dir, `f${String(i).padStart(4, '0')}.png`), frame)
    }

    const out = path.join(dir, 'out.mp4')
    await run('ffmpeg', [
      '-y', '-framerate', String(fps), '-i', path.join(dir, 'f%04d.png'),
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p',
      '-c:v', 'libx264', '-movflags', '+faststart', out
    ], { timeout: 60_000 })
    return await fs.promises.readFile(out)
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true })
  }
}

export const maxSegundos = 10

const varint = n => {
  const out = []
  while (n > 127) { out.push((n & 0x7f) | 0x80); n = Math.floor(n / 128) }
  out.push(n)
  return Buffer.from(out)
}
const campo = (num, bytes) => Buffer.concat([varint(num * 8 + 2), varint(bytes.length), Buffer.from(bytes)])

function armarBytes(stickerMessage, audioMessage) {
  const sticker = Buffer.from(proto.Message.StickerMessage.encode(stickerMessage).finish())
  const audio = proto.Message.AudioMessage.encode(audioMessage).finish()
  return campo(134, campo(1, campo(26, Buffer.concat([sticker, campo(26, audio)]))))
}

const marca = Symbol('stickerAudio')
let parcheado = false

function parchearEncode() {
  if (parcheado) return
  parcheado = true
  const original = proto.Message.encode.bind(proto.Message)
  const listo = bytes => ({ finish: () => bytes })

  proto.Message.encode = (msg, writer) => {
    if (!writer && msg?.[marca]) return listo(msg[marca])

    const dsm = msg?.deviceSentMessage
    if (!writer && dsm?.message?.[marca]) {
      const { deviceSentMessage, ...resto } = msg
      const interno = Buffer.concat([
        dsm.destinationJid ? campo(1, Buffer.from(dsm.destinationJid)) : Buffer.alloc(0),
        campo(2, dsm.message[marca]),
        dsm.phash ? campo(3, Buffer.from(dsm.phash)) : Buffer.alloc(0)
      ])
      return listo(Buffer.concat([Buffer.from(original(resto).finish()), campo(31, interno)]))
    }
    return original(msg, writer)
  }
}

const temporal = ext => path.join(os.tmpdir(), `${crypto.randomUUID()}.${ext}`)

export async function tieneSonido(video) {
  const archivo = temporal('mp4')
  await fs.promises.writeFile(archivo, video)
  try {
    const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', archivo])
    if (!stdout.trim()) return false
    const { stderr } = await run('ffmpeg', ['-i', archivo, '-t', String(maxSegundos), '-vn', '-af', 'volumedetect', '-f', 'null', '-'], { timeout: 60_000 })
    const max = /max_volume:\s*(-?[\d.]+) dB/.exec(stderr)
    return !!max && Number(max[1]) > -50
  } catch {
    return false
  } finally {
    fs.promises.rm(archivo, { force: true })
  }
}

async function aOpus(buffer) {
  const entrada = temporal('in')
  const salida = temporal('ogg')
  await fs.promises.writeFile(entrada, buffer)
  try {
    await run('ffmpeg', ['-y', '-i', entrada, '-vn', '-t', String(maxSegundos), '-c:a', 'libopus', '-b:a', '48k', '-ac', '1', '-ar', '48000', salida], { timeout: 60_000, windowsHide: true })
    const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', salida])
    return { ogg: await fs.promises.readFile(salida), segundos: Math.max(1, Math.min(maxSegundos, Math.round(Number(stdout) || 1))) }
  } finally {
    fs.promises.rm(entrada, { force: true })
    fs.promises.rm(salida, { force: true })
  }
}

export async function enviarStickerAudio(sock, chat, webp, audio, { animado = false, quoted } = {}) {
  const { ogg, segundos } = await aOpus(audio)

  try {
    parchearEncode()
    const opciones = { upload: sock.waUploadToServer }
    const { stickerMessage } = await prepareWAMessageMedia({ sticker: webp }, opciones)
    const { audioMessage } = await prepareWAMessageMedia({ audio: ogg, mimetype: 'audio/ogg; codecs=opus' }, opciones)

    stickerMessage.isAnimated = animado
    stickerMessage.width ||= 512
    stickerMessage.height ||= 512
    audioMessage.seconds = segundos
    audioMessage.ptt = true

    if (quoted?.key) {
      stickerMessage.contextInfo = {
        stanzaId: quoted.key.id,
        participant: quoted.key.participant || quoted.key.remoteJid,
        quotedMessage: quoted.message
      }
    }

    const mensaje = { stickerMessage, [marca]: armarBytes(stickerMessage, audioMessage) }
    await sock.relayMessage(chat, mensaje, { messageId: generateMessageIDV2(sock.user?.id) })
    return true
  } catch (e) {
    console.error('❌ sticker con audio:', e.message)
    await sock.sendMessage(chat, { sticker: webp }, { quoted })
    await sock.sendMessage(chat, { audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted })
    return false
  }
}