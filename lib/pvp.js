import { rand, tag, isBotJid, registrarRespondedor, pendienteDe } from './simple.js'
import { sendGif } from './helpers/media.js'
import { caja } from './helpers/caja.js'
import { economia } from './economia.js'

const apuestaMinima = economia.apuestaMinima
const tiempoReto = 60 * 1000
const tiempoElegir = 90 * 1000
const pausa = 3000

const sleep = ms => new Promise(r => setTimeout(r, ms))
const nombresJuego = { cf: 'cara o sello', dado: 'dados', ppt: 'piedra, papel o tijera' }
const manos = { piedra: '🪨', papel: '📄', tijera: '✂️' }
const ganaA = { piedra: 'tijera', papel: 'piedra', tijera: 'papel' }

const retos = new Map()

const users = () => global.db.data.users
const retoDe = jid => [...retos.values()].find(r => r.retador === jid || r.rival === jid)
const cerrar = reto => { clearTimeout(reto.timer); retos.delete(reto.retador) }
const decir = (sock, chat, text, mentions = []) => sock.sendMessage(chat, { text, mentions })

export const hayRetoPendiente = jid => [...retos.values()].some(r => r.rival === jid && r.estado === 'pendiente')

export function buscarRival(sock, m) {
  if (m.mentionedJid?.length) {
    const jid = m.mentionedJid[0]
    return isBotJid(sock, jid) ? null : m.pn(jid)
  }
  if (m.quoted?.sender) {
    const jid = m.pn(m.quoted.sender)
    if (isBotJid(sock, m.quoted.sender) || jid === m.sender) return null
    return jid
  }
  return null
}

export async function retar(sock, m, { juego, rival, args, usedPrefix }) {
  if (!m.isGroup) return m.reply(global.messages.group)
  if (rival === m.sender) return m.reply('_No puedes retarte a ti mismo, genio._')

  const rivalUser = users(m.chat)[rival]
  if (!rivalUser?.registered) {
    return m.reply(`_*${tag(rival)}* no está registrado, no puedes retarlo._`, { mentions: [rival] })
  }

  let lado = null
  if (juego === 'cf') {
    lado = (args[0] || '').toLowerCase()
    if (!['cara', 'sello'].includes(lado)) {
      return m.reply(`_Usa *${usedPrefix}cf @usuario <cara|sello> <cantidad>* para retar a alguien a cara o sello._ 🪙`)
    }
  }

  const cantidad = Number(juego === 'cf' ? args[1] : args[0])
  if (!Number.isInteger(cantidad) || cantidad <= 0) return m.reply('_Ingresa una cantidad válida para apostar._')
  if (cantidad < apuestaMinima) return m.reply(`_La apuesta mínima es de *${apuestaMinima}* monedas._`)

  const yo = users(m.chat)[m.sender]
  if (yo.coins < cantidad) {
    return m.reply(`_No tienes suficientes monedas para apostar *${cantidad}*._ 🪙\n\n_Tu saldo actual es de: *${yo.coins}* monedas._ 💰`)
  }
  if (rivalUser.coins < cantidad) {
    return m.reply(`_*${tag(rival)}* no tiene suficientes monedas para aceptar ese reto._ 🪙`, { mentions: [rival] })
  }

  if (retoDe(m.sender) || retoDe(rival) || pendienteDe(rival)) {
    return m.reply('_Ya hay un reto pendiente con alguno de los dos, espera a que se resuelva._')
  }

  const reto = { juego, retador: m.sender, rival, cantidad, lado, chat: m.chat, estado: 'pendiente', elecciones: {} }
  reto.timer = setTimeout(() => expirar(sock, reto), tiempoReto)
  retos.set(m.sender, reto)
  m.react('⚔️')

  const detalle = juego === 'cf'
    ? `\n_*${tag(m.sender)}* eligió *${lado}* y *${tag(rival)}* se queda con *${lado === 'cara' ? 'sello' : 'cara'}*._`
    : ''

  return m.reply(
    `_*${tag(m.sender)}* retó a *${tag(rival)}* a ${nombresJuego[juego]} por *${cantidad}* monedas._ ⚔️${detalle}\n\n_*${tag(rival)}*, tienes 1 minuto para aceptar con *${usedPrefix}aceptar* o rechazar con *${usedPrefix}rechazar*._`,
    { mentions: [m.sender, rival] }
  )
}

export async function aceptar(sock, m, usedPrefix) {
  const reto = [...retos.values()].find(r => r.rival === m.sender && r.estado === 'pendiente')
  if (!reto) return m.reply('_No tienes ningún reto pendiente._ 🥺')
  if (m.chat !== reto.chat) return m.reply('_Acepta el reto en el grupo donde te retaron._')

  const { retador, rival, cantidad } = reto
  if (users(reto.chat)[retador].coins < cantidad || users(reto.chat)[rival].coins < cantidad) {
    cerrar(reto)
    return m.reply('_Uno de los dos ya no tiene suficientes monedas, el reto se canceló._ 🪙')
  }

  if (reto.juego === 'ppt') {
    clearTimeout(reto.timer)
    reto.estado = 'eligiendo'
    reto.timer = setTimeout(() => expirar(sock, reto), tiempoElegir)
    return m.reply(
      `_¡Reto aceptado!_ ✊✋✌️\n_*${tag(retador)}* y *${tag(rival)}*, escríbanme *por privado* *${usedPrefix}elegir piedra*, *${usedPrefix}elegir papel* o *${usedPrefix}elegir tijera*. Tienen 90 segundos._`,
      { mentions: [retador, rival] }
    )
  }

  cerrar(reto)
  return reto.juego === 'cf' ? resolverCf(sock, reto) : resolverDado(sock, reto)
}

export async function rechazar(sock, m) {
  const reto = [...retos.values()].find(r => r.rival === m.sender && r.estado === 'pendiente')
  if (!reto) return m.reply('_No tienes ningún reto pendiente._ 🥺')

  cerrar(reto)
  return m.reply(`_*${tag(m.sender)}* rechazó el reto de *${tag(reto.retador)}*._ 🐔`, { mentions: [reto.retador, m.sender] })
}

export async function elegir(sock, m, opcion, usedPrefix) {
  if (m.isGroup) {
    if (m.isBotAdmin) await sock.sendMessage(m.chat, { delete: m.key }).catch(() => {})
    return decir(sock, m.chat, `_@${m.sender.split('@')[0]}, escríbeme tu elección *por privado*, no aquí, ¡que se ve!_ 🤫`, [m.sender])
  }

  const reto = [...retos.values()].find(r => r.estado === 'eligiendo' && (r.retador === m.sender || r.rival === m.sender))
  if (!reto) return m.reply('_No tienes ningún juego esperando tu elección._')

  const op = (opcion || '').toLowerCase()
  if (!manos[op]) {
    return m.reply(`_Usa *${usedPrefix}elegir piedra*, *${usedPrefix}elegir papel* o *${usedPrefix}elegir tijera*._`)
  }
  if (reto.elecciones[m.sender]) return m.reply('_Ya elegiste, espera a tu rival._')

  reto.elecciones[m.sender] = op
  await m.reply(`_Elegiste *${op}* ${manos[op]}. Espera a que tu rival elija..._`)

  if (reto.elecciones[reto.retador] && reto.elecciones[reto.rival]) {
    cerrar(reto)
    return resolverPpt(sock, reto)
  }
}

function transferir(reto, ganador, perdedor) {
  const u = users(reto.chat)
  if (u[perdedor].coins < reto.cantidad) return false
  u[perdedor].coins -= reto.cantidad
  u[ganador].coins += reto.cantidad
  u[ganador].exp += economia.expRetoGanado
  return true
}

async function mostrar(sock, reto, gif, corto, completo) {
  const enviado = await sendGif(sock, reto.chat, gif, '')
  if (enviado) await sleep(pausa)
  return decir(sock, reto.chat, enviado ? corto : completo, [reto.retador, reto.rival])
}

const textoGanador = (reto, ganador) =>
  `- _¡Ganó ${tag(ganador)}! Se lleva *${reto.cantidad}* monedas._ 🏆`

async function resolverCf(sock, reto) {
  const salio = Math.random() < 0.5 ? 'cara' : 'sello'
  const ladoRival = reto.lado === 'cara' ? 'sello' : 'cara'
  const ganador = salio === reto.lado ? reto.retador : reto.rival
  const perdedor = ganador === reto.retador ? reto.rival : reto.retador

  if (!transferir(reto, ganador, perdedor)) {
    return decir(sock, reto.chat, `_${tag(perdedor)} ya no tiene suficientes monedas, el reto se canceló._ 🪙`, [perdedor])
  }

  const texto = `${caja('  🪙 *「 CARA/SELLO 」* 🪙', [
    `  *${tag(reto.retador)}: _${reto.lado}._*`,
    `  *${tag(reto.rival)}: _${ladoRival}._*`,
    `  *CAYÓ: _${salio}._*`
  ], 17)}\n${textoGanador(reto, ganador)}`

  return mostrar(sock, reto, `cf-${salio}`, textoGanador(reto, ganador), texto)
}

async function resolverDado(sock, reto) {
  const a = rand(1, 6)
  let b = rand(1, 5)
  if (b >= a) b++
  const ganador = a > b ? reto.retador : reto.rival
  const perdedor = ganador === reto.retador ? reto.rival : reto.retador

  if (!transferir(reto, ganador, perdedor)) {
    return decir(sock, reto.chat, `_${tag(perdedor)} ya no tiene suficientes monedas, el reto se canceló._ 🪙`, [perdedor])
  }

  const texto = `${caja('   🎲 *「 DADOS 」* 🎲', [
    `      _${tag(reto.retador)}:  *${a}*_ ┃ _${tag(reto.rival)}:  *${b}*_`
  ], 15)}\n${textoGanador(reto, ganador)}`

  return mostrar(sock, reto, `dado-pvp-${a}-${b}`, textoGanador(reto, ganador), texto)
}

async function resolverPpt(sock, reto) {
  const a = reto.elecciones[reto.retador]
  const b = reto.elecciones[reto.rival]
  const gif = `ppt-pvp-${a}-${b}`
  const caja_ = caja('   ✊ *「 PPT 」* ✌️', [
    `   _${tag(reto.retador)}: ${manos[a]}_ ┃ _${tag(reto.rival)}: ${manos[b]}_`
  ], 13)

  if (a === b) {
    const empate = '- _¡Empate! Nadie pierde monedas_ 😐'
    return mostrar(sock, reto, gif, empate, `${caja_}\n${empate}`)
  }

  const ganador = ganaA[a] === b ? reto.retador : reto.rival
  const perdedor = ganador === reto.retador ? reto.rival : reto.retador

  if (!transferir(reto, ganador, perdedor)) {
    return decir(sock, reto.chat, `_${tag(perdedor)} ya no tiene suficientes monedas, el reto se canceló._ 🪙`, [perdedor])
  }

  return mostrar(sock, reto, gif, textoGanador(reto, ganador), `${caja_}\n${textoGanador(reto, ganador)}`)
}
async function expirar(sock, reto) {
  if (retos.get(reto.retador) !== reto) return
  cerrar(reto)

  if (reto.estado === 'pendiente') {
    return decir(sock, reto.chat,
      `_El reto entre ${tag(reto.retador)} y ${tag(reto.rival)} ha caducado porque no respondió a tiempo._ ⏰`,
      [reto.retador, reto.rival])
  }

  const [a, b] = [reto.retador, reto.rival].map(j => reto.elecciones[j])
  if (!a && !b) return decir(sock, reto.chat, '_Nadie eligió nada y se acabó el tiempo, el juego se canceló._ ⏰')

  const ganador = a ? reto.retador : reto.rival
  const perdedor = ganador === reto.retador ? reto.rival : reto.retador
  await decir(sock, reto.chat, `_${tag(perdedor)} no eligió nada y se acabó el tiempo._ ⏰`, [perdedor])

  if (!transferir(reto, ganador, perdedor)) {
    return decir(sock, reto.chat, `_${tag(perdedor)} ya no tiene suficientes monedas, el reto se canceló._ 🪙`, [perdedor])
  }
  return decir(sock, reto.chat, textoGanador(reto, ganador, perdedor), [reto.retador, reto.rival])
}

registrarRespondedor('reto', {
  tiene: hayRetoPendiente,
  aceptar: (sock, m, usedPrefix) => aceptar(sock, m, usedPrefix),
  rechazar: (sock, m) => rechazar(sock, m)
})