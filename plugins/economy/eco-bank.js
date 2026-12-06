import { economia } from '../../lib/economia.js'
import { caja, conImagen } from '../../lib/helpers/caja.js'

const cfg = economia.banco

let handler = async (m, { conn, user, args, usedPrefix, command }) => {
  if (command === 'bank' || command === 'banco') {
    const total = user.coins + user.bank
    return conImagen(conn, m, 'bank.jpg', `- _*Saldo en el banco:* ${user.bank} monedas._ 🏦\n- _*Dinero total:* ${total} monedas._ 🪙\n\n_Usa *${usedPrefix}guardar <cantidad>* para guardar monedas._ 🪙\n_Usa *${usedPrefix}retirar <cantidad>* para retirar monedas._ 💸\n_Lo que está en el banco no te lo pueden robar._ 🔒`)
  }

  const cantidad = Number(args[0])

  if (command === 'bankg' || command === 'guardar') {
    if (!Number.isInteger(cantidad) || cantidad <= 0) return m.reply('_Ingresa una cantidad válida para guardar._')

    const minGuardar = cfg.minimo
    if (cantidad < minGuardar) {
      return m.reply(`_El monto mínimo para guardar dinero en el banco es de *${minGuardar}* monedas._`)
    }

    const comision = Math.ceil(cantidad * cfg.comision)
    const totalDescontar = cantidad + comision

    if (user.coins < totalDescontar) {
      return m.reply(`_No tienes suficientes monedas. Necesitas *${totalDescontar}* (incluyendo la comisión de *${comision}*)._`)
    }

    user.coins -= totalDescontar
    user.bank += cantidad

    const texto = caja(' 🏦 *「 BANCO 」* 🏦', [
      ` _Guardaste: *${cantidad}* monedas._ 🪙`,
      ` _En el banco: *${user.bank}* monedas._ 🏦`,
      ` _En mano: *${user.coins}* monedas._ 💰`
    ])
    return m.reply(`${texto}\n- _Comisión del bot: *${comision}* monedas._ 🤖`)
  }

  if (!Number.isInteger(cantidad) || cantidad <= 0) return m.reply('_Ingresa una cantidad válida para retirar._')

  if (user.bank < cantidad) {
    return m.reply(`_No tienes suficientes monedas en el banco. Tu saldo en el banco es de: *${user.bank}* monedas._`)
  }

  user.coins += cantidad
  user.bank -= cantidad

  return m.reply(`- _Retiraste *${cantidad}* monedas del banco._ 🏦\n- _*Dinero en el banco:* ${user.bank} monedas._ 🪙\n- _*Tu saldo actual:* ${user.coins} monedas._ 💰`)
}

handler.command = ['bank', 'banco', 'bankg', 'guardar', 'bankr', 'retirar']
handler.help = ['banco']
handler.tags = ['eco']
handler.registered = true
handler.exp = 0

export default handler