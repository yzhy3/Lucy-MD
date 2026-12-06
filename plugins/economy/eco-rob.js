import { getTarget, tag, hms, leerDatos, elegirSinRepetir } from '../../lib/simple.js'
import { cuentaDe } from '../../lib/database.js'
import { economia, azar } from '../../lib/economia.js'

const cfg = economia.rob
const porDefecto = {
  exito: { texto: 'Le robaste {monedas} a {victima}', emoji: '😈' },
  fallo: { texto: 'Intentaste robarle a {victima}, pero te atrapó la policía y pagaste {monedas} de multa', emoji: '👮' }
}

const mensaje = (tipo, m, victima, monedas) => {
  const elegido = elegirSinRepetir(`rob:${tipo}:${m.sender}`, leerDatos('robos', {})[tipo] ?? [])
  const item = typeof elegido === 'string' ? { texto: elegido } : elegido
  const { texto, emoji = porDefecto[tipo].emoji } = item?.texto ? item : porDefecto[tipo]
  const premio = `*${monedas}* monedas`
  const frase = texto.includes('{monedas}') ? texto.replace('{monedas}', premio) : `${texto} ${premio}`
  return `_¡${frase.replaceAll('{victima}', `*${tag(victima)}*`)}!_ ${emoji}`.replaceAll('¡*', '*¡')
}

let handler = async (m, { user }) => {
  const target = m.pn(getTarget(m, ''))

  if (!target) {
    await m.reply('_Menciona a un usuario o responde a su mensaje para robarle._')
    return false
  }

  if (target === m.sender) {
    await m.reply('_No puedes robarte a ti mismo, idiota._')
    return false
  }

  const targetUser = cuentaDe(target)
  if (!targetUser || !targetUser.registered) {
    await m.reply(`_*${tag(target)}* no está registrado, no puedes robarle._`, { mentions: [target] })
    return false
  }

  if (targetUser.coins < cfg.minimoVictima) {
    await m.reply(`_*${tag(target)}* no tiene suficientes monedas para robarle, es un pobretón._ 😹`, { mentions: [target] })
    return false
  }

  if (Math.random() < cfg.probabilidad) {
    const porcentaje = cfg.porcentaje[0] + Math.random() * (cfg.porcentaje[1] - cfg.porcentaje[0])
    const monedas = Math.min(cfg.maximo, Math.floor(targetUser.coins * porcentaje))

    user.coins += monedas
    targetUser.coins -= monedas
    user.exp += cfg.exp

    return m.reply(mensaje('exito', m, target, monedas), { mentions: [m.sender, target] })
  }

  const multa = Math.min(user.coins, azar(cfg.multa))
  user.coins -= multa
  targetUser.coins += multa

  return m.reply(mensaje('fallo', m, target, multa), { mentions: [m.sender, target] })
}

handler.command = ['rob', 'robar']
handler.help = ['robar']
handler.tags = ['eco']
handler.registered = true
handler.group = true
handler.exp = 0
handler.cooldown = {
  key: 'lastRob',
  time: cfg.espera,
  message: ms => {
    const { h, m, s } = hms(ms)
    return `_¡Acabaste de robar!_ ⏰\n_Puedes volver a robar en ${h}h ${m}m ${s}s._`
  }
}

export default handler