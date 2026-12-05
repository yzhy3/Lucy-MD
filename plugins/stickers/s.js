import { createSticker, autorSticker } from '../../lib/sticker.js'

const isMedia = x => x && /^(image|video)\//.test(x.mimetype || '')

let handler = async (m, { conn, user }) => {
  const src = isMedia(m) ? m : isMedia(m.quoted) ? m.quoted : null

  if (!src) {
    await m.reply('_Manda o responde a una imagen o video para hacer un sticker._')
    return false
  }

  const isVideo = src.mimetype.startsWith('video/')

  if (isVideo && (src.msg?.seconds || 0) > 10) {
    await m.reply('_El video es muy largo, máx 10s._')
    return false
  }

  if (isVideo) await m.espera()

  try {
    const sticker = await createSticker(await src.download(), { isVideo, ...autorSticker(m, user) })
    await conn.sendMessage(m.chat, { sticker }, { quoted: m })
  } catch (e) {
    console.error('❌ Error creando sticker:', e.code === 'ENOENT' ? 'ffmpeg no está instalado' : e)
    await m.reply('_Error creando el sticker._')
    return false
  }
}

handler.command = /^(s|sticker|stiker)$/i
handler.help = ['s']
handler.tags = ['sticker']
handler.registered = true

export default handler
