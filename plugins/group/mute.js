import { getTarget, isBotJid, tag } from '../../lib/simple.js'
import { isOwnerJid, isParticipantAdmin, isGroupOwnerJid } from '../../lib/permissions.js'

let handler = async (m, { conn, text, command, chat, participants, groupMetadata }) => {
  const isMute = ['mute', 'mutar', 'silenciar'].includes(command)

  const target = getTarget(m, text)
  if (!target) {
    return m.reply(
      m.mentionedJid.length || m.quoted || text
        ? '_Número inválido._'
        : isMute
          ? '_Menciona o responde a un usuario para mutearlo._'
          : '_Menciona o responde a un usuario para desmutearlo._'
    )
  }

  const who = m.pn(target)

  if (isMute) {
    if (who === m.sender) return m.reply('_¡No puedes mutearte a ti mismo!_')
    if (isGroupOwnerJid(groupMetadata, target)) return m.reply('_¡No puedes mutear al dueño del grupo!_')
    if (isOwnerJid(who)) return m.reply('_¡No puedes mutear al dueño del bot!_')
    if (isBotJid(conn, target)) return m.reply('_¡No puedes mutearme!_')
    if (isParticipantAdmin(participants, target)) return m.reply('_No puedes mutear a un administrador._')

    if (chat.muted[who]) {
      return m.reply(`_${tag(who)} ya está muteado en este grupo._`, { mentions: [who] })
    }

    chat.muted[who] = true
    return m.reply(`_¡${tag(who)} fue muteado con éxito en este grupo!_`, { mentions: [who] })
  }

  if (!chat.muted[who]) {
    return m.reply(`_¡${tag(who)} no está muteado!_`, { mentions: [who] })
  }

  delete chat.muted[who]
  return m.reply(`_¡${tag(who)} desmuteado con éxito!_`, { mentions: [who] })
}

handler.command = ['mute', 'mutar', 'silenciar', 'unmute', 'desmutear']
handler.group = true
handler.admin = true
handler.botAdmin = true

export default handler
