import { economia } from '../../lib/economia.js'
import { rand } from '../../lib/simple.js'
import { sendResult } from '../../lib/helpers/media.js'
import { caja, lineaResultado, lineaSaldo } from '../../lib/helpers/caja.js'

const apuestaMinima = economia.apuestaMinima
const semilla = 5000
const aporte = 0.10

const triples = [
  ['diamante', '💎', 20, 0.4],
  ['estrella', '⭐', 10, 0.8],
  ['campana', '🔔', 6, 1.6],
  ['sandia', '🍉', 4, 2.5],
  ['uva', '🍇', 3, 3.5],
  ['limon', '🍋', 2, 4.5],
  ['cereza', '🍒', 1.5, 8]
]
const probJackpot = 0.25
const probPar = 13

const pares = [
  ['🍒', '🍒', '🍋'], ['🍋', '🍇', '🍋'], ['🍉', '🍉', '🔔'], ['⭐', '🍇', '🍇'],
  ['7️⃣', '7️⃣', '🍒'], ['💎', '🍉', '💎'], ['🔔', '⭐', '⭐'], ['7️⃣', '🍋', '7️⃣']
]
const sinPremio = [
  ['🍒', '🍋', '🍇'], ['🍉', '🔔', '⭐'], ['💎', '7️⃣', '🍒'], ['🍇', '🍒', '🔔'], ['⭐', '🍋', '💎'],
  ['🍋', '🍉', '7️⃣'], ['🔔', '💎', '🍇'], ['7️⃣', '⭐', '🍉'], ['🍒', '🔔', '💎'], ['🍇', '7️⃣', '🍋']
]

function leerPozo() {
  const db = global.db.data
  if (!Number.isFinite(db.jackpot) || db.jackpot < semilla) db.jackpot = semilla
  return db.jackpot
}

let handler = async (m, { conn, user, args, usedPrefix }) => {
  if (args[0] === undefined) {
    const premios = triples.map(([, s, mult]) => ` ${s}${s}${s} → _x${mult}_`)
    const menu = caja(' 🎰 *「 JACKPOT 」* 🎰', [' 7️⃣7️⃣7️⃣ → _todo el pozo._', ...premios])
    return m.reply(
      `${menu}\n- _Usa *${usedPrefix}jackpot <cantidad>* para apostar._\n- _Con *2* iguales recuperas tu apuesta._\n- _Pozo acumulado: *${leerPozo()}* monedas._ 💰`
    )
  }

  const apuesta = Number(args[0])
  if (!Number.isInteger(apuesta) || apuesta <= 0) return m.reply('_Ingresa una cantidad válida para apostar._')
  if (apuesta < apuestaMinima) return m.reply(`_La apuesta mínima es de *${apuestaMinima}* monedas._`)
  if (user.coins < apuesta) {
    return m.reply(`_No tienes suficientes monedas para apostar *${apuesta}*._ 🪙\n\n_Tu saldo actual es de: *${user.coins}* monedas._ 💰`)
  }

  user.coins -= apuesta
  user.exp += economia.expApuesta

  const tirada = Math.random() * 100
  let acumulado = probJackpot
  let triple = null
  for (const t of triples) {
    acumulado += t[3]
    if (tirada < acumulado) { triple = t; break }
  }

  let casillas, gif, premio = 0
  let primeraLinea = null

  if (tirada < probJackpot) {
    premio = Math.max(leerPozo(), apuesta * 10)
    global.db.data.jackpot = semilla
    casillas = ['7️⃣', '7️⃣', '7️⃣']
    gif = 'jackpot-777'
    primeraLinea = `- _¡JACKPOT! Ganaste *${premio - apuesta}* monedas!_ 🎉`
  } else if (triple) {
    const [nombre, simbolo, mult] = triple
    premio = Math.floor(apuesta * mult)
    casillas = [simbolo, simbolo, simbolo]
    gif = `jackpot-tres-${nombre}`
  } else if (tirada < acumulado + probPar) {
    const n = rand(0, pares.length - 1)
    premio = apuesta
    casillas = pares[n]
    gif = `jackpot-par-${n}`
  } else {
    const n = rand(0, sinPremio.length - 1)
    global.db.data.jackpot = leerPozo() + Math.floor(apuesta * aporte)
    casillas = sinPremio[n]
    gif = `jackpot-nada-${n}`
  }

  user.coins += premio

  const corto = `${primeraLinea ?? lineaResultado(apuesta, premio)}\n${lineaSaldo(user.coins)}`
  const completo = `${caja(' 🎰 *「 JACKPOT 」* 🎰', [`        ${casillas.join(' ┃ ')}`], 15)}\n${corto}`

  await m.react('🎰')
  return sendResult(conn, m, gif, corto, { wait: 3000, fallback: completo })
}

handler.command = ['jackpot', 'jp', 'slot']
handler.registered = true
handler.exp = 0

export default handler