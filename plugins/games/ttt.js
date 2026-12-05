import { buscarRival } from '../../lib/pvp.js'
import { contraBot, retar, jugar, partidaDe, reembolsarHuerfana } from '../../lib/ttt.js'
import { caja, separador } from '../../lib/helpers/caja.js'
import { economia } from '../../lib/economia.js'

const niveles = {
  facil: 'facil', easy: 'facil',
  normal: 'normal', medio: 'normal',
  imposible: 'imposible', dificil: 'imposible', hard: 'imposible'
}

const panel = p => `${caja(' ❌ *「 TRES EN RAYA 」* ⭕', [
  ` _${p}ttt *bot* → vs el bot._`,
  separador,
  ` _${p}ttt *@usuario* → vs usuario._`
], 18)}
- _Apuesta contra otro usuario con:_
- _${p}ttt *@usuario 500* (mínimo ${economia.ttt.apuestaMinima})._ ⚔️

- _Cambia la dificultad del bot con:_
- _${p}ttt *bot facil*, *normal* o *imposible*._ 🤖`

let handler = async (m, { conn, args, usedPrefix }) => {
  const p = usedPrefix
  const limpios = args.filter(a => !a.startsWith('@')).map(a => a.toLowerCase())
  const [opcion, nivel] = limpios

  const rival = buscarRival(conn, m)
  if (rival) {
    let apuesta = 0
    if (opcion !== undefined) {
      apuesta = Number(opcion)
      if (!Number.isInteger(apuesta) || apuesta <= 0) {
        return m.reply(`_Usa *${p}ttt @usuario 500* para apostar o solo *${p}ttt @usuario* para retar._ ⚔️`)
      }
    }
    return retar(conn, m, { rival, apuesta, usedPrefix })
  }

  if (['bot', 'ia'].includes(opcion)) {
    const dificultad = nivel === undefined ? 'normal' : niveles[nivel]
    if (!dificultad) return m.reply(`_Nivel no válido, usa *${p}ttt bot facil*, *normal* o *imposible*._ 🤖`)
    return contraBot(conn, m, { dificultad })
  }
  if (niveles[opcion]) return contraBot(conn, m, { dificultad: niveles[opcion] })

  return m.reply(panel(p))
}

handler.before = async (m, { conn, user }) => {
  if (m.fromMe || !m.text) return false

  const devuelto = reembolsarHuerfana(user, m.sender)
  if (devuelto) await m.reply(`_Se te devolvieron *${devuelto}* monedas de una partida que se cortó cuando el bot se reinició._ 🪙`)

  if (!partidaDe(m.sender)) return false

  const texto = m.text.trim()
  if (/^[1-9]$/.test(texto)) return jugar(conn, m, Number(texto))
  return false
}

handler.command = ['ttt', 'tresenraya', 'tictactoe']
handler.registered = true
handler.allowPrivate = true
handler.exp = 0

export default handler