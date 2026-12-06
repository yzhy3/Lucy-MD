import { getJson } from '../../lib/helpers/http.js'
import { sendMedias } from '../../lib/helpers/media.js'
import { descargar } from '../../lib/helpers/ytdlp.js'
import { precios } from '../../lib/economia.js'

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
  const q = encodeURIComponent(query)
  const data = encodeURIComponent(JSON.stringify({
    options: { query, scope: 'pins', rs: 'typed', source_url: `/search/pins/?q=${query}&rs=typed` },
    context: {}
  }))
  const link = `https://id.pinterest.com/resource/BaseSearchResource/get/?source_url=%2Fsearch%2Fpins%2F%3Fq%3D${q}%26rs%3Dtyped&data=${data}`

  const res = await getJson(link, {
    headers: {
      accept: 'application/json, text/javascript, */*; q=0.01',
      referer: 'https://id.pinterest.com/',
      'x-requested-with': 'XMLHttpRequest',
      'x-pinterest-pws-handler': 'www/index.js'
    }
  })

  return (res?.resource_response?.data?.results || [])
    .map(item => item.images?.orig?.url)
    .filter(Boolean)
}

const maxResultados = 5
const porDefecto = 1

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

    const medias = results.slice(0, Math.min(cantidad, maxResultados)).map(url => ({ type: 'image', url }))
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
