import { hms } from '../../lib/simple.js'
import { economia, azar } from '../../lib/economia.js'
import { conImagen } from '../../lib/helpers/caja.js'

const cfg = economia.hourly

let handler = async (m, { conn, user }) => {
  const recompensa = azar(cfg.monedas)
  const xpRecompensa = azar(cfg.exp)
  const diamantesRecompensa = azar(cfg.diamantes)

  user.coins += recompensa
  user.diamonds += diamantesRecompensa
  user.exp += xpRecompensa

  const lineas = [
    '- _Reclamaste tu recompensa de la hora, obtienes:_\n',
    `- _*${recompensa}* monedas._ 🪙`,
    `- _*${xpRecompensa}* XP._ ✨`
  ]
  if (diamantesRecompensa) lineas.push(`- _*${diamantesRecompensa}* diamante${diamantesRecompensa === 1 ? '' : 's'}._ 💎`)
  return conImagen(conn, m, 'hourly.jpg', lineas.join('\n'))
}

handler.command = ['hourly', 'horario', 'hora']
handler.help = ['hora']
handler.tags = ['eco']
handler.registered = true
handler.exp = 0
handler.cooldown = {
  key: 'lastHourly',
  time: cfg.espera,
  message: ms => {
    const { m, s } = hms(ms)
    return `_Ya reclamaste tu recompensa de la hora._ ⏰\n_Puedes volver a reclamarla en ${m}m ${s}s._`
  }
}

export default handler
