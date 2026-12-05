import fs from 'fs'
import { spawn } from 'child_process'
import fetch from 'node-fetch'
import { Jimp } from 'jimp'
import webp from 'node-webpmux'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const tmpDir = path.join(__dirname, '../../tmp')

/**
 * Inyecta los metadatos EXIF (packname y author) en el buffer WebP
 */
async function agregarExifSticker(webpBuffer, packname, author = '') {
  const img = new webp.Image()
  await img.load(webpBuffer)

  const json = {
    'sticker-pack-id': 'com.kyoto.ttsticker.' + Date.now(),
    'sticker-pack-name': packname,
    'sticker-pack-publisher': author,
    'emojis': ['✨']
  }

  const exifAttr = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00, 0x00, 0x00
  ])
  const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8')
  const exif = Buffer.concat([exifAttr, jsonBuffer])
  exif.writeUIntLE(jsonBuffer.length, 14, 4)

  img.exif = exif
  return await img.save(null)
}

/**
 * Usa Gemini Vision para detectar las coordenadas del sticker en la captura de TikTok
 */
async function recortarStickerConIA(buffer, mimeType = 'image/jpeg') {
  const image = await Jimp.read(buffer)
  const width = image.width
  const height = image.height

  const base64Image = buffer.toString('base64')
  const apiKey = global.ia?.key || process.env.GEMINI_API_KEY || ''

  if (!apiKey) {
    throw new Error('Configura global.ia.key en settings.js (Gemini API key)')
  }

  const prompt = [
    'Localiza el sticker o imagen meme que está dentro de los comentarios (o en el centro) de esta captura de pantalla de TikTok.',
    'Ignora el video principal de arriba, los avatares circulares de usuarios, los textos de comentarios y los menús inferiores.',
    'Devuelve ÚNICAMENTE un JSON válido con las coordenadas normalizadas de 0 a 1000 del recuadro exacto del sticker:',
    '{"ymin": 0, "xmin": 0, "ymax": 1000, "xmax": 1000}'
  ].join('\n')

  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: prompt },
          {
            inline_data: {
              mime_type: mimeType.includes('png') ? 'image/png' : 'image/jpeg',
              data: base64Image
            }
          }
        ]
      }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    })
  })

  const textRes = await response.text()
  let data
  try {
    data = JSON.parse(textRes)
  } catch {
    throw new Error('Respuesta inválida de Gemini: ' + textRes.slice(0, 100))
  }

  if (data.error) {
    throw new Error(data.error.message || 'Error en la API de Gemini')
  }

  let rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || ''
  let box
  try {
    // Limpiar posibles markdown
    rawText = rawText.replace(/```json|```/g, '').trim()
    box = JSON.parse(rawText)
  } catch {
    throw new Error('No se pudo parsear las coordenadas del sticker')
  }

  if (!box.ymin && !box.xmin) throw new Error('Coordenadas inválidas')

  const x = Math.max(0, Math.floor((box.xmin / 1000) * width))
  const y = Math.max(0, Math.floor((box.ymin / 1000) * height))
  const w = Math.min(width - x, Math.max(10, Math.floor(((box.xmax - box.xmin) / 1000) * width)))
  const h = Math.min(height - y, Math.max(10, Math.floor(((box.ymax - box.ymin) / 1000) * height)))

  image.crop({ x, y, w, h }).contain({ w: 512, h: 512 })
  return await image.getBuffer('image/png')
}

let handler = async (m, { conn, usedPrefix, command }) => {
  try {
    const q = m.quoted ? m.quoted : m
    const mime = (q.msg || q).mimetype || ''
    if (!/image\/(jpe?g|png|webp)/.test(mime)) {
      return m.reply(`_Responde a una *captura de TikTok* con *${usedPrefix + command}*._`)
    }

    await m.espera?.() || m.react('⏳')

    const buffer = await q.download()
    if (!buffer) return m.reply('_Error al descargar la imagen._')

    // 1. IA detecta y recorta
    const pngRecortado = await recortarStickerConIA(buffer, mime)

    // 2. Convertir a WebP con ffmpeg
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true })
    const inputPath = path.join(tmpDir, `ttin-${Date.now()}.png`)
    const outputPath = path.join(tmpDir, `ttout-${Date.now()}.webp`)
    fs.writeFileSync(inputPath, pngRecortado)

    await new Promise((resolve, reject) => {
      const p = spawn('ffmpeg', [
        '-y', '-i', inputPath,
        '-vcodec', 'libwebp',
        '-lossless', '0',
        '-q:v', '85',
        '-loop', '0',
        '-an', '-vsync', '0',
        outputPath
      ])
      let err = ''
      p.stderr.on('data', d => (err += d.toString()))
      p.on('close', code => (code === 0 ? resolve() : reject(new Error(err.slice(-200)))))
    })

    const webpData = fs.readFileSync(outputPath)
    try { fs.unlinkSync(inputPath) } catch {}
    try { fs.unlinkSync(outputPath) } catch {}

    // 3. EXIF con pack de Kyoto
    const pack = typeof global.packname === 'function'
      ? global.packname({ grupo: m.isGroup ? (await conn.groupMetadata(m.chat)).subject : null, usuario: m.pushName, cursiva: s => s })
      : (global.config?.bot?.name || 'Kyoto')

    const stickerConExif = await agregarExifSticker(webpData, pack || 'Kyoto', '')

    await conn.sendMessage(m.chat, { sticker: stickerConExif }, { quoted: m })
    await m.react?.('✅')
  } catch (e) {
    console.error('ttsticker:', e)
    await m.react?.('❌')
    await m.reply(`_Error en ttsticker: ${e.message}_`)
  }
}

handler.command = ['ttsticker', 'stickertt', 'recortartt', 'ttsticker']
handler.help = ['ttsticker']
handler.tags = ['sticker']

export default handler
