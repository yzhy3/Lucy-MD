import { hms } from '../../lib/simple.js'
import { economia, azar } from '../../lib/economia.js'

const cfg = economia.mine2

let handler = async (m, { user }) => {
  const minedXP = azar(cfg.exp)

  user.exp += minedXP

  return m.reply(`_Minaste y encontraste *${minedXP} XP*._ ✨⛏️`)
}

handler.command = ['minexp', 'mine2', 'minar2', 'minarxp']
handler.help = ['minarxp']
handler.tags = ['eco']
handler.registered = true
handler.exp = 0
handler.cooldown = {
  key: 'lastMineXP',
  time: cfg.espera,
  message: ms => {
    const { h, m, s } = hms(ms)
    return `_¡Acabaste de minar!_ ⛏️\n_Puedes volver a minar *XP* en ${h}h ${m}m y ${s}s._ ⏰`
  }
}

export default handler