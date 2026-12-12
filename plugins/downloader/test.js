import yts from 'yt-search'
import { precios, mensajeSinDiamantes } from '../../lib/economia.js'

const api = 'https://celestapi.qzz.io'
const key = 'marin-bot'

// Cambia esta URL por la base donde corre tu archivo Express con /download/ytvideo
const ytVideoApi = (process.env.YTVVIDEO_API_URL || 'https://tu-api.com').replace(/\/+$/, '')

const comandosAudio = ['play', 'ytmp3', 'yt']
const comandosVideo = ['play2', 'ytmp4', 'yt2']

const esLink = texto => /(?:youtube\.com|youtu\.be)/.test(texto || '')
const extraerId = url => {
  const match = url?.match(/(?:v=|\/(?:shorts|embed|v)\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/)
  return match ? match[1] : null
}

const precio = command => comandosVideo.includes(command) ? precios.videoYoutube : precios.descarga

let handler = async (m, { conn, args, text, command, user, usedPrefix }) => {
  if (!text) return m.reply('_Escribe lo que quieres buscar._')

  const isAudio = comandosAudio.includes(command)
  const conLink = esLink(args[0])
  const costo = precio(command)

  if (!conLink && user.diamonds < costo) {
    return m.reply(mensajeSinDiamantes(costo, user, usedPrefix))
  }

  await m.espera()

  try {
    // 1. Buscar el video o usar el link directo
    let video
    if (!conLink) {
      const search = await yts(text)
      video = search.videos?.[0]
      if (!video) {
        await m.reply('_No se encontraron resultados._')
        return false
      }
    } else {
      const url = args[0]
      const id = extraerId(url)
      const info = id ? await yts({ videoId: id }).catch(() => null) : null
      video = { ...info, url }
    }

    const videoUrl = video.url || args[0]

    let title = video.title || 'YouTube'
    let canal = video.author?.name || 'Desconocido'
    let duracion = video.timestamp || ''
    let thumbnail = video.thumbnail || null
    let mediaUrl = null

    if (isAudio) {
      // 2A. Audio con celestapi
      const dlEndpoint = `${api}/api/download/ytaudio?url=${encodeURIComponent(videoUrl)}&apiKey=${encodeURIComponent(key)}`
      const resDl = await fetch(dlEndpoint).then(r => r.json())
      const payload = resDl?.result || resDl?.data || {}
      mediaUrl = payload.download_url || payload.dl || payload.url

      if (!resDl?.status || !mediaUrl) {
        console.error('Error en respuesta API audio:', resDl)
        await m.reply(global.messages?.error || '_No se pudo descargar el audio desde la API._')
        return false
      }

      title = payload.title || title
      canal = payload.channel || payload.author || canal
      duracion = payload.duration || duracion
      thumbnail = payload.thumbnail || thumbnail
    } else {
      // 2B. Video con tu endpoint /download/ytvideo
      const metaEndpoint = `${ytVideoApi}/download/ytvideo?url=${encodeURIComponent(videoUrl)}&quality=360`
      const resMeta = await fetch(metaEndpoint).then(r => r.json())

      if (!resMeta?.status || !resMeta?.result) {
        console.error('Error en respuesta API video:', resMeta)
        await m.reply(resMeta?.error || global.messages?.error || '_No se pudo preparar el video._')
        return false
      }

      title = resMeta.result.title || title
      thumbnail = resMeta.result.thumbnail || thumbnail

      // Pedimos el stream directo a tu servidor para evitar bloqueos de headers/IP en el enlace final
      mediaUrl = `${ytVideoApi}/download/ytvideo?url=${encodeURIComponent(videoUrl)}&quality=360&download=stream`
    }

    if (!conLink && costo > 0) {
      user.diamonds -= costo
    }

    const caption = `【 ✿ 】 _\`୨୧ Download\` ───── *${title}*_

> _✐ \`Canal\` ── ${canal}_
> _ⴵ \`Duración\` ── ${duracion}_
> _ \`Enlace\` ── ${videoUrl}_

> _──  ִ    ۟  *¡Enviando ${isAudio ? 'audio' : 'video'}, por favor espera!*_`

    // 3. Enviar miniatura + info
    if (thumbnail) {
      await conn.sendMessage(m.chat, { image: { url: thumbnail }, caption }, { quoted: m }).catch(() => m.reply(caption))
    } else {
      await m.reply(caption)
    }

    // 4. Descargar el archivo en Buffer
    const mediaRes = await fetch(mediaUrl)
    if (!mediaRes.ok) {
      throw new Error(`Error al bajar archivo (HTTP ${mediaRes.status})`)
    }

    const contentType = mediaRes.headers.get('content-type') || ''
    if (contentType.includes('application/json') || contentType.includes('text/html')) {
      throw new Error(`La respuesta no es un archivo multimedia (Content-Type: ${contentType})`)
    }

    const mediaBuffer = Buffer.from(await mediaRes.arrayBuffer())
    if (!mediaBuffer.length) {
      await m.reply('_Error al procesar el archivo descargado._')
      return false
    }

    const safeName = title.replace(/[^\w\s-]/g, '').trim() || 'media'

    if (isAudio) {
      await conn.sendMessage(
        m.chat,
        {
          audio: mediaBuffer,
          mimetype: 'audio/mpeg',
          fileName: `${safeName}.mp3`,
          ptt: false
        },
        { quoted: m }
      )
    } else {
      await conn.sendMessage(
        m.chat,
        {
          video: mediaBuffer,
          mimetype: 'video/mp4',
          fileName: `${safeName}.mp4`
        },
        { quoted: m }
      )
    }

    return true
  } catch (e) {
    console.error('❌ youtube:', e.message)
    await m.reply(global.messages?.error || '_Ocurrió un error inesperado. Intenta de nuevo._')
    return false
  }
}

handler.command = [...comandosAudio, ...comandosVideo]
handler.descarga = true
handler.registered = true
handler.help = ['play', 'play2']
handler.tags = ['dl']
handler.diamonds = (m, { args = [], command }) => esLink(args[0]) ? precio(command) : 0

export default handler