import { getJson } from '../../lib/helpers/http.js'
import { sendMedias } from '../../lib/helpers/media.js'
import { descargar } from '../../lib/helpers/ytdlp.js'
import { precios } from '../../lib/economia.js'

const maxResultados = 5
const porDefecto = 1

function extractUrls(payload) {
  const candidates = [
    payload?.data?.results,
    payload?.data?.images,
    payload?.data?.pins,
    payload?.results,
    payload?.images,
    payload?.data,
    payload?.result,
  ]

  for (const list of candidates) {
    if (Array.isArray(list)) {
      const urls = list
        .map(item => {
          if (typeof item === 'string') return item
          return item?.url || item?.image || item?.src || item?.images?.orig?.url || item?.media_url || null
        })
        .filter(Boolean)
      if (urls.length) return urls
    }
  }

  const singleUrl =
    payload?.data?.url ||
    payload?.data?.video ||
    payload?.data?.image ||
    payload?.url ||
    payload?.result?.url ||
    (typeof payload?.data === 'string' ? payload.data : null) ||
    (typeof payload?.result === 'string' ? payload.result : null)

  return singleUrl ? [singleUrl] : []
}

async function fetchMediaBuffer(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!res.ok) throw new Error(`HTTP ${res.status} al descargar media`)
  const contentType = res.headers.get('content-type') || ''
  const isVideo = contentType.includes('video') || /\.(mp4|mov|webm)(\?|$)/i.test(url)
  return {
    video: isVideo,
    buffer: Buffer.from(await res.arrayBuffer()),
  }
}

async function downloadPin(url) {
  const endpoint = `${global.api.marin.url}/api/pinterest/download?apiKey=${encodeURIComponent(global.api.marin.key)}&url=${encodeURIComponent(url)}`
  const json = await getJson(endpoint)
  const [mediaUrl] = extractUrls(json)

  if (mediaUrl) {
    return await fetchMediaBuffer(mediaUrl)
  }

  const [{ buffer }] = await descargar(url, 'video')
  return { video: true, buffer }
}

async function searchPins(query, limit) {
  const endpoint = `${global.api.marin.url}/api/search/pinterest?apiKey=${encodeURIComponent(global.api.marin.key)}&query=${encodeURIComponent(query)}&limit=${limit}`
  const json = await getJson(endpoint)
  return extractUrls(json)
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  if (!text) {
    return m.reply(`_Usa *${usedPrefix + command} <búsqueda> <1-5>* (El número es la cantidad de imágenes que quieres)._`)
  }

  await m.espera(text.includes('https://') ? undefined : '🔍')
  try {
    if (text.includes('https://')) {
      const targetUrl = args.find(arg => arg.includes('https://')) || text.trim()
      const { video, buffer } = await downloadPin(targetUrl)
      await conn.sendMessage(
        m.chat,
        video ? { video: buffer, mimetype: 'video/mp4' } : { image: buffer },
        { quoted: m },
      )
      return
    }

    const [, busqueda, numero] = text.trim().match(/^(.*?)(?:\s+([1-5]))?$/)
    const cantidad = Math.min(numero ? Number(numero) : porDefecto, maxResultados)

    const results = await searchPins(busqueda, cantidad)
    if (!results.length) {
      await m.reply(`_No encontré resultados para *${busqueda}*._`)
      return false
    }

    const medias = results.slice(0, cantidad).map(url => ({ type: 'image', url }))
    await sendMedias(conn, m.chat, medias, m)
  } catch (e) {
    console.error('❌ pinterest:', e)
    await m.reply(global.messages.error)
    return false
  }
}

handler.command = ['pinterest', 'pin', 'pins']
handler.help = ['pinterest']
handler.tags = ['bs']
handler.registered = true
handler.diamonds = (m, { text }) => text?.includes('https://') ? precios.descarga : 0

export default handler