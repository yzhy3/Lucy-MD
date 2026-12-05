import { getTarget, isBotJid, tag } from '../../lib/simple.js'
import { isOwnerJid, isParticipantAdmin } from '../../lib/permissions.js'
import { maxWarns, advertir } from '../../lib/helpers/warns.js'

let handler = async (m, { conn, text, command, chat, participants }) => {
  switch (command) {
    case 'warn':
    case 'advertir': {
      const target = getTarget(m, text)
      if (!target) return m.reply('_Menciona o responde al mensaje de un usuario para advertirlo._')

      const who = m.pn(target)

      let reason = text.replace(/@\d+/g, '').trim()
      if (m.quoted && m.quoted.sender === target) reason = text
      if (!reason) reason = 'sin especificar'

      if (who === m.sender) return m.reply('_¡No puedes advertirte a ti mismo!_')
      if (isOwnerJid(who)) return m.reply('_¡No puedes advertir al dueño del bot!_')
      if (isBotJid(conn, target) || isParticipantAdmin(participants, target))
        return m.reply('_¡No puedes advertir a un administrador!_')

      return advertir(conn, m, chat, { who, target, reason })
    }

    case 'unwarn':
    case 'quitaradvertencia': {
      const target = getTarget(m, text)
      if (!target) return m.reply('_Menciona o responde al mensaje de un usuario para quitarle una advertencia._')

      const who = m.pn(target)
      if (!chat.warns[who]) {
        return m.reply(`_${tag(who)} no tiene ninguna advertencia._`, { mentions: [who] })
      }

      chat.warns[who] -= 1
      const count = chat.warns[who]
      if (count <= 0) delete chat.warns[who]

      return m.reply(
        `- _Se retiró una advertencia a ${tag(who)}._\n- _*Advertencias actuales:* ${count}/${maxWarns}_`,
        { mentions: [who] }
      )
    }

    case 'warnlist': {
      const list = Object.entries(chat.warns).filter(([, n]) => n > 0)
      if (!list.length) return m.reply('_No hay usuarios con advertencias en este grupo._')

      let message = '*[ ADVERTENCIAS DEL GRUPO ]*\n\n'
      list.forEach(([jid, n], i) => {
        message += `- _${i + 1}. ${tag(jid)} - *${n}/${maxWarns}*_\n`
      })
      return m.reply(message, { mentions: list.map(([jid]) => jid) })
    }
  }
}

handler.command = ['warn', 'advertir', 'unwarn', 'quitaradvertencia', 'warnlist']
handler.group = true
handler.admin = true

export default handler
