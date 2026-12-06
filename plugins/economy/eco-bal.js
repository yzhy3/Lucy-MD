import { getTarget } from '../../lib/simple.js'
import { cuentaDe } from '../../lib/database.js'
import { getNeedExp } from '../../lib/level.js'
import { caja, conImagen } from '../../lib/helpers/caja.js'

let handler = async (m, { conn, text }) => {
  const targetJid = m.pn(getTarget(m, text)) || m.sender
  const u = cuentaDe(targetJid)

  if (!u || !u.registered) {
    return m.reply('_Ese usuario no está registrado, no se puede ver su balance._')
  }

  return conImagen(conn, m, 'bal.jpg', caja(' 💰 *「 BALANCE 」* 💰', [
    ` _Usuario: *${u.name}*_ 👤`,
    ` _Monedas: *${u.coins}*_ 🪙`,
    ` _Diamantes: *${u.diamonds}*_ 💎`,
    ` _Exp: *${u.exp}/${getNeedExp(u.level)}*_ ✨`,
    ` _Nivel: *${u.level}*_ ⭐`
  ]))
}

handler.command = /^(bal|balance|wallet|dinero)$/i
handler.help = ['dinero']
handler.tags = ['eco']
handler.registered = true


export default handler