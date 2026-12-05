import { tag } from '../../lib/simple.js'
import { isOwnerJid, isGroupOwnerJid } from '../../lib/permissions.js'

const espera = ms => new Promise(r => setTimeout(r, ms))
const girando = new Set()

let handler = async (m, { conn, participants, groupMetadata }) => {
  if (girando.has(m.chat)) {
    await m.reply('_Ya hay una ruleta girando, espera a que termine._ 🔫')
    return false
  }

  const candidatos = participants.filter(p =>
    !p.admin &&
    !isGroupOwnerJid(groupMetadata, p.id) &&
    ![p.id, p.jid, p.lid, p.phoneNumber, m.pn(p.id)].some(isOwnerJid)
  )
  if (!candidatos.length) {
    await m.reply('_No hay a quién sacar, aquí todos son admins._ 🤷')
    return false
  }

  const elegido = candidatos[Math.floor(Math.random() * candidatos.length)]
  const who = m.pn(elegido.id)
  girando.add(m.chat)
  try {
    await m.reply('_Girando la ruleta rusa..._ 🔫')
    await espera(3000)
    await conn.sendMessage(m.chat, { text: `_¡Bang! La bala le tocó a *${tag(who)}*, adiós._ 💀`, mentions: [who] })
    await espera(1500)
    const res = await conn.groupParticipantsUpdate(m.chat, [elegido.id], 'remove')
    if (String(res?.[0]?.status ?? '200') !== '200') {
      await m.reply(global.messages.botAdmin)
      return false
    }
  } finally {
    girando.delete(m.chat)
  }
}

handler.command = ['ruletarusa', 'rs', 'kickrandom']
handler.group = true
handler.admin = true
handler.botAdmin = true

export default handler