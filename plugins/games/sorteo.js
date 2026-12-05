import { tag } from '../../lib/simple.js'

let handler = async (m, { conn, args, participants }) => {
  const objeto = args.join(' ').trim()
  if (!objeto) return m.reply('_Debes especificar el objeto a sortear._')

  if (!participants.length) {
    return m.reply('_No hay suficientes participantes en el grupo para realizar un sorteo._')
  }

  const ganador = participants[Math.floor(Math.random() * participants.length)]
  const jid = ganador.phoneNumber || ganador.id

  await conn.sendMessage(m.chat, {
    text: `- _¡Sorteo de *${objeto}*! 🎉_\n- _El ganador es... *¡${tag(jid)}!*_ 🏆`,
    mentions: [jid]
  }, { quoted: m })
}

handler.command = ['sorteo']
handler.group = true

export default handler
