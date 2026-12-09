import { addExif, cajaSticker, autorSticker } from '../../lib/sticker.js'

let handler = async (m, { conn, text, user }) => {
  const q = m.quoted?.mtype === 'stickerMessage' ? m.quoted : m.mtype === 'stickerMessage' ? m : null
  if (!q) {
    await m.reply('_Responde a un sticker para cambiar el wm._')
    return false
  }

  let [packname, author] = text.split('|').map(v => v.trim())
  if (!packname) packname = cajaSticker(autorSticker(m, user))
  if (!author) author = global.sticker?.author ?? ''

  const sticker = addExif(await q.download(), packname, author)
  await conn.sendMessage(m.chat, { sticker }, { quoted: m })
}

handler.command = ['wm', 'take', 'robarsticker']
handler.help = ['robarsticker']
handler.tags = ['sticker']
handler.registered = true

export default handler
