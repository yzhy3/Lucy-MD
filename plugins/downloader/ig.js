import { precios, siHayTexto } from '../../lib/economia.js'
import { publicacion, avisoPrivado } from '../../lib/helpers/ytdlp.js'

let handler = async (m, { conn, args }) => {
  if (!/^https?:\/\/\S*instagram\.com\//i.test(args[0] || '')) {
    await m.reply('_Ingresa el link de la publicación o reel de Instagram que quieres descargar._')
    return false
  }

  await m.espera()
  try {
    for (const { video, buffer } of await publicacion(args[0])) {
      await conn.sendMessage(m.chat, video ? { video: buffer, mimetype: 'video/mp4' } : { image: buffer }, { quoted: m })
    }
  } catch (e) {
    console.error('❌ instagram:', e.message)
    if (e.privado) await m.reply(avisoPrivado('Instagram'))
    else await m.reply(global.messages.error)
    return false
  }
}

handler.command = ['ig', 'instagram']
handler.help = ['instagram']
handler.tags = ['dl']
handler.registered = true
handler.diamonds = siHayTexto(precios.descarga)

export default handler
