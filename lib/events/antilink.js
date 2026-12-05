import { tag } from '../simple.js'

const linkRegex = /chat\.whatsapp\.com\/[0-9A-Za-z]{20,24}/i
const channelRegex = /whatsapp\.com\/channel\/[0-9A-Za-z]{20,24}/i

export default async function antilinkEvent(sock, m) {
  try {
    if (!m.isGroup || m.isAdmin || m.isOwner || m.fromMe) return false

    const chat = global.db.data.chats[m.chat]
    if (!chat?.antilink) return false

    const text = m.text || ''
    if (!linkRegex.test(text) && !channelRegex.test(text)) return false

    if (!m.isBotAdmin) {
      await sock.sendMessage(m.chat, {
        text: global.messages.botAdmin,
        mentions: [m.sender]
      }, { quoted: m })
      return false
    }

    try {
      if (text.includes(`https://chat.whatsapp.com/${await sock.groupInviteCode(m.chat)}`)) return false
    } catch {}

    try {
      await sock.sendMessage(m.chat, {
        text: `_¡*${tag(m.sender)}*, los links no están permitidos aquí!_`,
        mentions: [m.sender]
      }, { quoted: m })

      await sock.sendMessage(m.chat, { delete: m.key })
      await sock.groupParticipantsUpdate(m.chat, [m.key.participant || m.sender], 'remove')
    } catch (e) {
      console.error('❌ Error antilink:', e)
      await sock.sendMessage(m.chat, {
        text: `_No pude eliminar a *${tag(m.sender)}*, ocurrió un error inesperado._`,
        mentions: [m.sender]
      }, { quoted: m })
    }
    return true
  } catch (e) {
    console.error('❌ Error antilink:', e)
    return false
  }
}
