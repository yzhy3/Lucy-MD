import { tag, pick, formatTime, registrarRespondedor, pendienteDe } from './simple.js'
import { caja, separador } from './helpers/caja.js'
import { economia } from './economia.js'

const lineasGanadoras = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
]

const tableroVacio = () => Array(9).fill(null)
const libres = t => t.flatMap((v, i) => (v ? [] : [i]))
const lleno = t => libres(t).length === 0
const otra = marca => (marca === 'X' ? 'O' : 'X')

function ganador(t) {
  for (const linea of lineasGanadoras) {
    const [a, b, c] = linea
    if (t[a] && t[a] === t[b] && t[a] === t[c]) return { marca: t[a], linea }
  }
  return null
}

const alAzar = arr => arr[Math.floor(Math.random() * arr.length)]

function casillaGanadora(t, marca) {
  for (const i of libres(t)) {
    t[i] = marca
    const gana = ganador(t)?.marca === marca
    t[i] = null
    if (gana) return i
  }
  return -1
}

function valor(t, turno, yo, profundidad) {
  const g = ganador(t)
  if (g) return g.marca === yo ? 10 - profundidad : profundidad - 10

  const libre = libres(t)
  if (!libre.length) return 0

  const valores = libre.map(i => {
    t[i] = turno
    const v = valor(t, otra(turno), yo, profundidad + 1)
    t[i] = null
    return v
  })
  return turno === yo ? Math.max(...valores) : Math.min(...valores)
}

function jugadaBot(tablero, marca, dificultad) {
  const t = [...tablero]
  const libre = libres(t)

  if (dificultad === 'facil') return alAzar(libre)

  if (dificultad === 'normal') {
    const gana = casillaGanadora(t, marca)
    if (gana >= 0) return gana
    const bloquea = casillaGanadora(t, otra(marca))
    if (bloquea >= 0) return bloquea
    return alAzar(libre)
  }

  const valores = libre.map(i => {
    t[i] = marca
    const v = valor(t, otra(marca), marca, 1)
    t[i] = null
    return v
  })
  const mejor = Math.max(...valores)
  return alAzar(libre.filter((_, k) => valores[k] === mejor))
}

const tiempoReto = 60 * 1000
const botId = 'bot'
const marcas = { X: '❌', O: '⭕' }
const numeros = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣']
const nombresNivel = { facil: 'Fácil', normal: 'Normal', imposible: 'Imposible' }

const partidas = new Map()
const retos = new Map()
let contador = 0

const users = () => global.db.data.users
const nombre = jid => (jid === botId ? global.config.bot.name : tag(jid))
const humanos = p => p.jugadores.filter(j => j !== botId)
const marcaActual = p => (p.turno === 0 ? 'X' : 'O')
const decir = (sock, chat, text, mentions = [], quoted) =>
  sock.sendMessage(chat, { text, mentions: mentions.filter(j => j !== botId) }, quoted ? { quoted } : {})

export const partidaDe = jid => [...partidas.values()].find(p => p.jugadores.includes(jid))
const retoDe = jid => [...retos.values()].find(r => r.retador === jid || r.rival === jid)

export const hayRetoPendiente = jid => [...retos.values()].some(r => r.rival === jid)

function dibujar(p) {
  const [x, o] = p.jugadores
  const fila = f => '   ' + [0, 1, 2].map(c => {
    const i = f * 3 + c
    return p.tablero[i] ? marcas[p.tablero[i]] : numeros[i]
  }).join('  ')

  return caja(null, [`  _${nombre(x)}_ → ❌`, `  _${nombre(o)}_ → ⭕`, separador, fila(0), fila(1), fila(2)], 14)
}

const lineaTurno = p =>
  `- _*${nombre(p.jugadores[p.turno])}* escribe un número del *1* al *9*._`

function crearPartida({ chat, jugadores, apuesta = 0, dificultad = null }) {
  return { id: ++contador, chat, jugadores, tablero: tableroVacio(), turno: 0, apuesta, dificultad, timer: null }
}

function programar(sock, p) {
  clearTimeout(p.timer)
  p.timer = setTimeout(() => agotado(sock, p), economia.ttt.turno)
}

async function empezar(sock, p, quoted) {
  partidas.set(p.id, p)
  programar(sock, p)

  const lineas = [
    lineaTurno(p),
    `- _${p.dificultad ? 'Tienes' : 'Tienen'} *${economia.ttt.turno / 1000}* segundos por turno._ ⏳`
  ]
  if (p.apuesta) lineas.push(`- _Apuesta: *${p.apuesta}* monedas c/u._ 💰`)
  if (p.dificultad) {
    lineas.push(`- _Nivel *${nombresNivel[p.dificultad]}*: *${economia.ttt.bot[p.dificultad]}* monedas si ganas._ 🤖`)
  }

  return decir(sock, p.chat, `${dibujar(p)}\n${lineas.join('\n')}`, p.jugadores, quoted)
}

const cerrar = p => {
  clearTimeout(p.timer)
  partidas.delete(p.id)
}

function premioBot(user, dificultad) {
  const t = economia.ttt
  const espera = t.botEspera - (Date.now() - (user.lastTtt || 0))
  if (espera > 0) return `- _Sin premio por ahora, podrás ganar monedas contra el bot en *${formatTime(espera)}*._ ⏳`

  const monedas = t.bot[dificultad]
  user.coins += monedas
  user.exp += t.expBot
  user.lastTtt = Date.now()
  return `- _¡Ganaste *${monedas}* monedas!_ 🪙`
}

function resolver(p, ganadorJid) {
  cerrar(p)
  const u = users(p.chat)
  const [uno, dos] = humanos(p)

  if (!dos) {
    if (ganadorJid === botId) return [`- _*${nombre(botId)}* te ganó, ¡suerte para la próxima!_ 🤖`]
    if (ganadorJid === null) return ['- _¡Empate!_ 😐']
    return [`- _¡Le ganaste a *${nombre(botId)}*!_ 🏆`, premioBot(u[uno], p.dificultad)]
  }

  if (p.apuesta) for (const j of [uno, dos]) u[j].tttApuesta = 0

  if (ganadorJid === null) {
    if (p.apuesta) for (const j of [uno, dos]) u[j].coins += p.apuesta
    return [`- _¡Empate!${p.apuesta ? ' Cada uno recupera su apuesta.' : ''}_ 😐`]
  }

  const bote = p.apuesta * 2
  if (p.apuesta) {
    u[ganadorJid].coins += bote
    u[ganadorJid].exp += economia.expRetoGanado
  }
  return [`- _¡Ganó *${tag(ganadorJid)}*!${p.apuesta ? ` Se lleva *${bote}* monedas.` : ''}_ 🏆`]
}

async function agotado(sock, p) {
  if (partidas.get(p.id) !== p) return
  const perdedor = p.jugadores[p.turno]

  let lineas
  if (humanos(p).length === 1) {
    cerrar(p)
    lineas = ['- _Partida cancelada, no hay premio._ 🤖']
  } else {
    lineas = resolver(p, p.jugadores.find(j => j !== perdedor))
  }

  return decir(sock, p.chat,
    `${dibujar(p)}\n- _*${tag(perdedor)}* no jugó a tiempo._ ⏰\n${lineas.join('\n')}`,
    p.jugadores)
}

export function reembolsarHuerfana(user, jid) {
  const n = user.tttApuesta
  if (!n || partidaDe(jid)) return 0
  user.tttApuesta = 0
  user.coins += n
  return n
}

function poner(p, casilla) {
  p.tablero[casilla] = marcaActual(p)
  if (ganador(p.tablero)) return { ganador: p.jugadores[p.turno] }
  if (lleno(p.tablero)) return { ganador: null }
  p.turno = 1 - p.turno
  return null
}

export async function jugar(sock, m, numero) {
  const p = partidaDe(m.sender)
  if (!p || p.chat !== m.chat) return false

  if (p.jugadores[p.turno] !== m.sender) {
    m.react(global.reacciones?.wait ?? '⏳')
    return true
  }

  const casilla = numero - 1
  if (p.tablero[casilla]) {
    await m.reply('_Esa casilla ya está ocupada, elige otra._ 🚫')
    return true
  }

  let fin = poner(p, casilla)
  if (!fin && p.jugadores[p.turno] === botId) fin = poner(p, jugadaBot(p.tablero, marcaActual(p), p.dificultad))

  if (fin) {
    const lineas = resolver(p, fin.ganador)
    await decir(sock, p.chat, `${dibujar(p)}\n${lineas.join('\n')}`, p.jugadores, m)
    return true
  }

  programar(sock, p)
  await decir(sock, p.chat, `${dibujar(p)}\n${lineaTurno(p)}`, p.jugadores, m)
  return true
}

export async function contraBot(sock, m, { dificultad }) {
  if (partidaDe(m.sender)) return m.reply('_Ya estás en una partida de tres en raya._ 🎮')
  if (retoDe(m.sender)) return m.reply('_Tienes un reto pendiente, espera a que lo respondan o caduque._ ⏳')

  return empezar(sock, crearPartida({ chat: m.chat, jugadores: [m.sender, botId], dificultad }), m)
}

export async function retar(sock, m, { rival, apuesta, usedPrefix }) {
  if (!m.isGroup) return m.reply(global.messages.group)
  if (rival === m.sender) return m.reply('_No puedes retarte a ti mismo, genio._ 🤡')

  const u = users(m.chat)
  if (!u[rival]?.registered) {
    return m.reply(`_*${tag(rival)}* no está registrado._ 📝`, { mentions: [rival] })
  }

  if (apuesta) {
    const minimo = economia.ttt.apuestaMinima
    if (apuesta < minimo) return m.reply(`_La apuesta mínima es de *${minimo}* monedas._ 🪙`)
    if (u[m.sender].coins < apuesta) {
      return m.reply(`- _No tienes suficientes monedas para apostar *${apuesta}*._ 🪙\n- _Tu saldo actual es de *${u[m.sender].coins}* monedas._ 💰`)
    }
    if (u[rival].coins < apuesta) {
      return m.reply(`_*${tag(rival)}* no tiene suficientes monedas para esa apuesta._ 🪙`, { mentions: [rival] })
    }
  }

  if (partidaDe(m.sender)) return m.reply('_Ya estás en una partida de tres en raya._ 🎮')
  if (partidaDe(rival)) return m.reply(`_*${tag(rival)}* ya está en una partida, espera a que termine._ 🎮`, { mentions: [rival] })
  if (retoDe(m.sender) || retoDe(rival) || pendienteDe(rival)) {
    return m.reply('_Ya hay un reto pendiente con alguno de los dos, espera a que se resuelva._ ⏳')
  }

  const reto = { retador: m.sender, rival, apuesta, chat: m.chat }
  reto.timer = setTimeout(() => expirar(sock, reto), tiempoReto)
  retos.set(m.sender, reto)
  m.react('⚔️')

  const detalle = apuesta ? ` por *${apuesta}* monedas` : ' (sin apuesta)'
  return m.reply(
    `- _*${tag(m.sender)}* retó a *${tag(rival)}* a tres en raya${detalle}._ ⚔️\n\n- _*${tag(rival)}*, tienes 1 minuto para aceptar con *${usedPrefix}aceptar* o rechazar con *${usedPrefix}rechazar*._`,
    { mentions: [m.sender, rival] }
  )
}

const cerrarReto = reto => {
  clearTimeout(reto.timer)
  retos.delete(reto.retador)
}

export async function aceptar(sock, m) {
  const reto = [...retos.values()].find(r => r.rival === m.sender)
  if (!reto) return m.reply('_No tienes ningún reto pendiente._ 🥺')
  if (m.chat !== reto.chat) return m.reply('_Acepta el reto en el grupo donde te retaron._ 👥')

  const { retador, rival, apuesta } = reto
  const u = users(reto.chat)
  cerrarReto(reto)

  if (partidaDe(retador) || partidaDe(rival)) {
    return m.reply('_Alguno de los dos ya está en otra partida, el reto se canceló._ 🎮')
  }
  if (apuesta && (u[retador].coins < apuesta || u[rival].coins < apuesta)) {
    return m.reply('_Uno de los dos ya no tiene suficientes monedas, el reto se canceló._ 🪙')
  }

  if (apuesta) {
    for (const j of [retador, rival]) {
      u[j].coins -= apuesta
      u[j].tttApuesta = apuesta
    }
  }

  const jugadores = pick([[retador, rival], [rival, retador]])
  return empezar(sock, crearPartida({ chat: reto.chat, jugadores, apuesta }), m)
}

export async function rechazar(sock, m) {
  const reto = [...retos.values()].find(r => r.rival === m.sender)
  if (!reto) return m.reply('_No tienes ningún reto pendiente._ 🥺')

  cerrarReto(reto)
  return m.reply(`_*${tag(m.sender)}* rechazó el reto de *${tag(reto.retador)}*._ 🐔`, { mentions: [reto.retador, m.sender] })
}

async function expirar(sock, reto) {
  if (retos.get(reto.retador) !== reto) return
  cerrarReto(reto)
  return decir(sock, reto.chat,
    `_El reto de *${tag(reto.retador)}* a *${tag(reto.rival)}* caducó porque no respondió a tiempo._ ⏰`,
    [reto.retador, reto.rival])
}

registrarRespondedor('ttt', {
  tiene: hayRetoPendiente,
  aceptar: (sock, m) => aceptar(sock, m),
  rechazar: (sock, m) => rechazar(sock, m)
})