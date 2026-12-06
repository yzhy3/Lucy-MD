import { economia, azar } from '../../lib/economia.js'
import { conImagen } from '../../lib/helpers/caja.js'

const cfg = economia.weekly

let handler = async (m, { conn, user }) => {
  const recompensa = azar(cfg.monedas)
  const xpRecompensa = azar(cfg.exp)
  const diamantesRecompensa = azar(cfg.diamantes)

  user.coins += recompensa
  user.diamonds += diamantesRecompensa
  user.exp += xpRecompensa

  return conImagen(conn, m, 'weekly.jpg', `
- _Reclamaste tu recompensa semanal, obtienes:_\n
- _*${recompensa}* monedas._ 🪙
- _*${xpRecompensa}* XP._ ✨
- _*${diamantesRecompensa}* diamantes._ 💎`.trim())
}

handler.command = ['weekly', 'semanal', 'recompensasemanal']
handler.help = ['semanal']
handler.tags = ['eco']
handler.registered = true
handler.exp = 0
handler.cooldown = {
  key: 'lastWeekly',
  time: cfg.espera,
  message: ms => {
    const d = Math.floor(ms / 86_400_000)
    const h = Math.floor(ms / 3_600_000) % 24
    const min = Math.floor(ms / 60_000) % 60
    return `_Ya reclamaste tu recompensa semanal._ ⏰\n_Puedes volver a reclamarla en ${d}d ${h}h ${min}m._`
  }
}

export default handler
