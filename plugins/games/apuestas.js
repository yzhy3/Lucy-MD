import { rand } from '../../lib/simple.js'
import { sendResult, enEspera } from '../../lib/helpers/media.js'
import { caja, lineaResultado, lineaSaldo } from '../../lib/helpers/caja.js'
import { buscarRival, retar } from '../../lib/pvp.js'
import { economia } from '../../lib/economia.js'

const apuestaMinima = economia.apuestaMinima

const ventaja = {
  cf: 0.49,
  ruleta: 0,
  ruletaAFavor: 0.05,
  dado: 0,
  dadoAFavor: 0.18,
  ppt: 0
}

const esperaGif = { cf: 2000, ruleta: 3500, dado: 3000, ppt: 3500 }

const emojiJuego = { cf: '🪙', ruleta: '🎡', dado: '🎲', ppt: '✊' }

const aliasJuegos = {
  cf: 'cf', coinflip: 'cf', caraosello: 'cf',
  ruleta: 'ruleta', roulette: 'ruleta',
  dado: 'dado', dados: 'dado',
  ppt: 'ppt', piedrapapel: 'ppt'
}

let handler = async (m, { conn, user, args, usedPrefix, command }) => {
  const cmd = aliasJuegos[command]

  const rival = cmd === 'ruleta' ? null : buscarRival(conn, m)
  const limpios = args.filter(a => !a.startsWith('@'))
  if (rival) {
    return retar(conn, m, { juego: cmd, rival, args: limpios, usedPrefix })
  }
  args = limpios

  const uso = {
    cf: `- _Usa *${usedPrefix}cf <cara|sello> <cantidad>* para apostar monedas._\n- _Contra otro usuario: *${usedPrefix}cf @usuario <cara|sello> <cantidad>*._`,
    ruleta: `- _Usa *${usedPrefix}ruleta <rojo|negro|verde> <cantidad>* para apostar monedas._\n- _*Rojo* y *negro* pagan x2, *verde* paga x14._`,
    dado: `- _Usa *${usedPrefix}dado <cantidad>* para apostar monedas contra el bot._\n- _Contra otro usuario: *${usedPrefix}dado @usuario <cantidad>*._`,
    ppt: `- _Usa *${usedPrefix}ppt <piedra|papel|tijera> <cantidad>* para apostar monedas contra el bot._\n- _Contra otro usuario: *${usedPrefix}ppt @usuario <cantidad>*._`
  }

  const eleccion = cmd === 'dado' ? null : (args[0] || '').toLowerCase()
  const cantidad = Number(cmd === 'dado' ? args[0] : args[1])

  const opciones = { cf: ['cara', 'sello'], ruleta: ['rojo', 'negro', 'verde'], ppt: ['piedra', 'papel', 'tijera'] }[cmd]
  if (opciones && !opciones.includes(eleccion)) return m.reply(uso[cmd])

  if ((cmd === 'dado' ? args[0] : args[1]) === undefined) return m.reply(uso[cmd])
  if (!Number.isInteger(cantidad) || cantidad <= 0) return m.reply('_Ingresa una cantidad válida para apostar._')
  if (cantidad < apuestaMinima) return m.reply(`_La apuesta mínima es de *${apuestaMinima}* monedas._`)

  if (user.coins < cantidad) {
    return m.reply(`- _No tienes suficientes monedas para apostar *${cantidad}*._ 🪙\n- _Tu saldo actual es de: *${user.coins}* monedas._ 💰`)
  }
  if (await enEspera(m, user)) return

  user.coins -= cantidad
  let premio = 0
  let titulo, ancho, detalle
  let gif

  if (cmd === 'cf') {
    const gana = Math.random() < ventaja.cf
    const salio = gana ? eleccion : (eleccion === 'cara' ? 'sello' : 'cara')
    if (gana) premio = cantidad * 2

    titulo = '  🪙 *「 CARA/SELLO 」* 🪙'
    ancho = 17
    detalle = [`  _Escogiste: *${eleccion}*._`, `  _Cayó: *${salio}*._`]
    gif = `cf-${salio}`
  }

  if (cmd === 'ruleta') {
    const colorDe = n => n === 0 ? 'verde' : n <= 7 ? 'rojo' : 'negro'
    let numero = rand(0, 14)
    if (colorDe(numero) === eleccion && Math.random() < ventaja.ruleta) {
      while (colorDe(numero) === eleccion) numero = rand(0, 14)
    } else if (eleccion !== 'verde' && colorDe(numero) !== eleccion && Math.random() < ventaja.ruletaAFavor) {
      while (colorDe(numero) !== eleccion) numero = rand(1, 14)
    }
    const color = colorDe(numero)
    const emoji = { verde: '🟢', rojo: '🔴', negro: '⚫' }[color]
    if (color === eleccion) premio = cantidad * (color === 'verde' ? 14 : 2)

    titulo = '  🎡 *「 RULETA 」* 🎡'
    ancho = 16
    detalle = [`  _Apostaste a: *${eleccion}*._`, `  _Cayó en: ${emoji} *${numero}*._`]
    gif = `ruleta-${numero}`
  }

  if (cmd === 'dado') {
    let tu = rand(1, 6)
    let bot = rand(1, 6)
    if (tu > bot && Math.random() < ventaja.dado) [tu, bot] = [bot, tu]
    else if (bot > tu && Math.random() < ventaja.dadoAFavor) [tu, bot] = [bot, tu]
    if (tu > bot) premio = cantidad * 2

    titulo = '   🎲 *「 DADOS 」* 🎲'
    ancho = 15
    detalle = [`      _Tú:  *${tu}*_ ┃ _Bot:  *${bot}*_`]
    gif = `dado-${tu}-${bot}`
  }

  if (cmd === 'ppt') {
    const emojis = { piedra: '🪨', papel: '📄', tijera: '✂️' }
    const leGanaA = { piedra: 'tijera', papel: 'piedra', tijera: 'papel' }
    const pierdeContra = { piedra: 'papel', papel: 'tijera', tijera: 'piedra' }
    let botElige = ['piedra', 'papel', 'tijera'][rand(0, 2)]
    if (leGanaA[eleccion] === botElige && Math.random() < ventaja.ppt) botElige = pierdeContra[eleccion]
    const gana = leGanaA[eleccion] === botElige

    if (eleccion === botElige) premio = cantidad
    else if (gana) premio = cantidad * 2

    titulo = '   ✊ *「 PPT 」* ✌️'
    ancho = 13
    detalle = [`   _Tú: ${emojis[eleccion]}_ ┃ _Bot: ${emojis[botElige]}_`]
    gif = `ppt-${eleccion}-${botElige}`
  }

  user.coins += premio
  user.exp += economia.expApuesta

  const corto = `${lineaResultado(cantidad, premio)}\n${lineaSaldo(user.coins)}`
  const completo = `${caja(titulo, detalle, ancho)}\n${corto}`

  await m.react(emojiJuego[cmd])
  return sendResult(conn, m, gif, corto, { wait: esperaGif[cmd], fallback: completo })
}

handler.command = Object.keys(aliasJuegos)
handler.registered = true
handler.exp = 0

export default handler