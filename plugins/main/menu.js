import fs from 'fs'
import { fileURLToPath } from 'url'
import { getNeedExp } from '../../lib/level.js'
import { caja } from '../../lib/helpers/caja.js'
import { comandosMenu } from '../../lib/helpers/nsfw.js'
import { precios } from '../../lib/economia.js'

const banner = fileURLToPath(new URL('../../storage/img/menu.jpg', import.meta.url))

const tags = {
  downloader: '❄️ DESCARGAS'
}

const defaultMenu = {
  before: `Hola, @${m.sender.split('@')[0]}`
}

let handler = async (m, { conn }) => {
  try {
    let who = m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : m.fromMe ? conn.user.jid : m.sender
    let mentions = [who]
    
    let text = `${defaultMenu.before}\n\nAquí tienes el menú de comandos.`
    let img = fs.readFileSync(banner)
    let jpegThumbnail = img // O una versión minificada si lo prefieres
    
    await conn.sendMessage(m.chat, {
      document: img,
      fileName: `${global.config?.bot?.name || 'Menu'}.png`,
      mimetype: 'image/png',
      caption: text,
      fileLength: 1900,
      jpegThumbnail,
      contextInfo: {
        mentionedJid: mentions,
        isForwarded: true,
        forwardingScore: 999,
        externalAdReply: {
          title: '',
          body: `あ ${global.config?.bot?.name || 'Bot'}`,
          thumbnail: img,
          sourceUrl: '',
          mediaType: 1,
          renderLargerThumbnail: true
        }
      }
    }, { quoted: m })
    
  } catch (e) {
    console.error('[MENU] Error:', e)
    await conn.sendMessage(m.chat, { text: '❎ Error al mostrar el menú: ' + e.message }, { quoted: m })
  }
}

handler.command = /^(menu|help|ayuda|comandos)$/i

export default handler