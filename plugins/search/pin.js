import { getJson } from '../../lib/helpers/http.js'
import { sendMedias } from '../../lib/helpers/media.js'
import { descargar } from '../../lib/helpers/ytdlp.js'
import { precios } from '../../lib/economia.js'

const maxResultados = 5
const porDefecto = 1

async function downloadPin(url) {
  let id = url.match(/pin\/(\d+)/)?.[1]
  if (!id) {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20_000) })
    id = res.url.match(/pin\/(\d+)/)?.[1]
  }
  if (!id) throw new Error('pin no encontrado')

  const info = await getJson(`https://widgets.pinterest.com/v3/pidgets/pins/info/?pin_ids=${id}`).catch(() => null)
  const pin = info?.data?.[0]
  if (pin?.images && !pin.videos) {
    const mejor = Object.values(pin.images).sort((a, b) => b.width * b.height - a.width * a.height)[0].url
    for (const link of [mejor.replace(/\/\d+x\//, '/originals/'), mejor]) {
      const res = await fetch(link, { signal: AbortSignal.timeout(30_000) })
      if (res.ok) return { video: false, buffer: Buffer.from(await res.arrayBuffer()) }
    }
  }

  const [{ buffer }] = await descargar(`https://www.pinterest.com/pin/${id}/`, 'video')
  return { video: true, buffer }
}

async function searchPins(query) {
  const endpoint = `${global.api.marin.url}/api/search/pinterest?apiKey=${global.api.marin.key}&query=${encodeURIComponent(query)}`
  const res = await getJson(endpoint)

  if (res?.status === true && Array.isArray(res.data) && res.data.length) {
    return res.data
      .filter(item => item.image_url || item.video_url)
      .map(item => {
        const isVideo = item.video_url && item.video_url.trim() !== ''
        return {
          type: isVideo ? 'video' : 'image',
          url: isVideo ? item.video_url : item.image_url,
          caption:
            `ㅤ۟∩　ׅ　★　ׅ　🅟𝖨𝖭 🅢earch　ׄᰙ　\n\n` +
            `${item.grid_title ? `𖣣ֶㅤ֯⌗ ☆  ⬭ *Título* › ${item.grid_title}\n` : ''}` +
            `${item.description ? `𖣣ֶㅤ֯⌗ ☆  ⬭ *Descripción* › ${item.description}\n` : ''}` +
            `${item.pinner?.full_name ? `𖣣ֶㅤ֯⌗ ☆  ⬭ *Autor* › ${item.pinner.full_name}\n` : ''}` +
            `${item.pinner?.username ? `𖣣ֶㅤ֯⌗ ☆  ⬭ *Usuario* › ${item.pinner.username}\n` : ''}` +
            `${item.pinner?.follower_count ? `𖣣ֶㅤ֯⌗ ☆  ⬭ *Seguidores* › ${item.pinner.follower_count}\n` : ''}` +
            `${item.created_at ? `𖣣ֶㅤ֯⌗ ☆  ⬭ *Fecha* › ${item.created_at}\n` : ''}`,
        }
      })
  }

  return []
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  if (!text) return m.reply(`_Usa *${usedPrefix + command} <búsqueda> <1-5>* (El número es la cantidad de imágenes que quieres)._`)

  await m.espera(text.includes('https://') ? undefined : '🔍')
  try {
    if (text.includes('https://')) {
      const { video, buffer } = await downloadPin(args[0])
      await conn.sendMessage(m.chat, video ? { video: buffer, mimetype: 'video/mp4' } : { image: buffer }, { quoted: m })
      return
    }

    const [, busqueda, numero] = text.trim().match(/^(.*?)(?:\s+([1-5]))?$/)
    const cantidad = numero ? Number(numero) : porDefecto

    const results = await searchPins(busqueda)
    if (!results.length) {
      await m.reply(`_No encontré resultados para *${busqueda}*._`)
      return false
    }

    const medias = results.slice(0, Math.min(cantidad, maxResultados))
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