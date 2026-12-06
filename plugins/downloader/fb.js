import { precios, siHayTexto } from '../../lib/economia.js'
import { descargar, avisoPrivado } from '../../lib/helpers/ytdlp.js'

let handler = async (m, { conn, args }) => {
  if (!/^https?:\/\/\S*(facebook\.com|fb\.watch|fb\.com)\//i.test(args[0] || '')) {
    await m.reply('_Ingresa el link del video de Facebook que quieres descargar._')
    return false
  }

  await m.espera()
  try {
    const [{ buffer }] = await descargar(args[0], 'video')
    await conn.sendMessage(m.chat, { video: buffer, mimetype: 'video/mp4' }, { quoted: m })
  } catch (e) {
    console.error('❌ facebook:', e.message)
    await m.reply(e.privado ? avisoPrivado('Facebook') : global.messages.error)
    return false
  }
}

handler.command = ['facebook', 'fb', 'fbvideo']
handler.help = ['facebook']
handler.tags = ['dl']
handler.registered = true
handler.diamonds = siHayTexto(precios.descarga)

export default handler
