import { hms } from '../../lib/simple.js'
import { economia, azar } from '../../lib/economia.js'

const cfg = economia.mine

let handler = async (m, { user }) => {
  const recompensa = azar(cfg.monedas)

  user.coins += recompensa
  user.exp += azar(cfg.exp)

  return m.reply(`_¡Minaste y encontraste *${recompensa}* monedas!_ ⛏️`)
}

handler.command = ['mine', 'minar']
handler.help = ['minar']
handler.tags = ['eco']
handler.registered = true
handler.exp = 0
handler.cooldown = {
  key: 'lastMine',
  time: cfg.espera,
  message: ms => {
    const { h, m, s } = hms(ms)
    return `_¡Acabaste de minar!_ ⛏️\n_Puedes volver a minar en ${h}h ${m}m ${s}s._ ⏰`
  }
}

export default handler
