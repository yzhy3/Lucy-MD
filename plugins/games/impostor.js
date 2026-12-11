import { tag, leerDatos, elegirSinRepetir } from '../../lib/simple.js'
import { normalizeJid } from '../../lib/helpers/jid.js'
import { caja } from '../../lib/helpers/caja.js'
import { economia } from '../../lib/economia.js'

const minimo = 3
const maximo = 10
const largoPista = 30
const faltasMaximas = 2

const palabras = {
  unirse: ['unirse', 'unirme', 'entrar', 'jugar', 'join'],
  empezar: ['empezar', 'iniciar', 'comenzar', 'arrancar', 'start'],
  salir: ['salir', 'salirme', 'abandonar', 'leave'],
  terminar: ['terminar', 'cancelar', 'acabar', 'parar', 'stop', 'cerrar'],
  palabra: ['palabra'],
  ayuda: ['ayuda', 'help', 'reglas', 'info']
}

const partidas = new Map()
global.juegosPrivados ??= {}
global.juegosPrivados.impostor = partidas

const limpiar = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim()
const enLista = xs => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs.join('')
const tiempoTexto = ms => ms % 60000 ? `${ms / 1000} segundos` : `${ms / 60000} minuto${ms === 60000 ? '' : 's'}`
const cantidadImpostores = n => n >= 9 ? 3 : n >= 6 ? 2 : 1
const actual = p => p.vivos[p.turno]
const vivas = p => partidas.get(p.chat) === p
const esImpostor = (p, j) => p.impostores.includes(j)
const impostoresVivos = p => p.vivos.filter(j => esImpostor(p, j))
const inocentesVivos = p => p.vivos.filter(j => !esImpostor(p, j))
const impostoresTexto = n => n === 1 ? '*1* impostor' : `*${n}* impostores`
const quedan = p => `${impostoresVivos(p).length === 1 ? 'Queda' : 'Quedan'} ${impostoresTexto(impostoresVivos(p).length)} entre *${p.vivos.length}* jugadores.`

function barajar(lista) {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = lista[i]
    lista[i] = lista[j]
    lista[j] = t
  }
  return lista
}

function categoriaDe(palabra) {
  const datos = leerDatos('game/impostor', {})
  const opciones = Object.keys(datos).filter(k => datos[k]?.includes(palabra))
  return opciones[Math.floor(Math.random() * opciones.length)] || null
}

function todasLasPalabras() {
  const datos = leerDatos('game/impostor', {})
  return [...new Set(Object.values(datos).flat().filter(Boolean))]
}

function buscar(m) {
  const ids = [m.sender, m.key?.remoteJid, m.key?.remoteJidAlt, m.key?.participant, m.key?.participantAlt].map(normalizeJid).filter(Boolean)
  for (const p of partidas.values()) {
    const jugador = p.jugadores.find(j => ids.includes(j))
    if (jugador) return { p, jugador }
  }
  return {}
}

function enOtroJuego(m) {
  const ids = [m.sender, m.key?.remoteJid, m.key?.remoteJidAlt, m.key?.participant, m.key?.participantAlt].map(normalizeJid).filter(Boolean)
  return Object.entries(global.juegosPrivados).some(([juego, mapa]) => juego !== 'impostor' && [...mapa.values()].some(p => p.estado !== 'terminada' && p.jugadores.some(j => ids.includes(j))))
}

const mencionados = (p, texto) => p.vistos.filter(j => texto.includes(tag(j)))

function conMenciones(m) {
  const reply = m.reply
  m.reply = (texto, extra = {}) => {
    const conocidos = [m.sender, ...[...partidas.values()].flatMap(p => p.vistos)]
    return reply(texto, { mentions: [...new Set(conocidos)].filter(j => String(texto).includes(tag(j))), ...extra })
  }
}

const decirGrupo = (conn, p, texto) =>
  conn.sendMessage(p.chat, { text: texto, mentions: mencionados(p, texto) }).catch(e => console.error('❌ impostor:', e.message))

async function privado(conn, p, jugador, texto) {
  try {
    await conn.sendMessage(jugador, { text: texto, mentions: mencionados(p, texto) })
    return true
  } catch (e) {
    console.error('❌ impostor:', e.message)
    await decirGrupo(conn, p, `_No le pude escribir por privado a ${tag(jugador)}, que me escriba algo por privado y use *${p.usedPrefix + p.command} palabra*._ 📩`)
    return false
  }
}

const aTodos = (conn, p, texto, extra = []) => Promise.all([...p.vivos, ...extra].map(j => {
  const t = typeof texto === 'function' ? texto(j) : texto
  return t ? privado(conn, p, j, t) : null
}))

function sala(p, encabezado = '') {
  const llena = p.jugadores.length >= maximo
  const pie = llena
    ? [`_Sala llena, ${tag(p.creador)} la arranca respondiendo *empezar* a este mensaje._`]
    : [`_Únete con *${p.usedPrefix + p.command}* o respondiendo *unirme* a este mensaje, pueden jugar de ${minimo} a ${maximo}._`]
  if (!llena && p.jugadores.length >= minimo) pie.push(`_${tag(p.creador)} la arranca respondiendo *empezar* a este mensaje._`)
  if (p.jugadores.length >= minimo) pie.push(`_Con ${p.jugadores.length} jugadores habría ${impostoresTexto(cantidadImpostores(p.jugadores.length))}._ 🕵️`)
  pie.push('_Las palabras les llegan por privado y desde allá se juega._')
  const partes = [
    encabezado && '- ' + encabezado,
    p.jugadores.length > 1 && p.jugadores.map((j, i) => `- _${i + 1}. ${tag(j)}_${j === p.creador ? ' 👑' : ''}`).join('\n'),
    pie.map(l => '- ' + l).join('\n')
  ]
  return partes.filter(Boolean).join('\n\n')
}

const panel = (usedPrefix, command) => `${caja(' 🕵️ *「 IMPOSTOR 」* 🕵️', [
  ` _${usedPrefix + command} → abrir la sala o unirte._`,
  ` _${usedPrefix + command} palabra → te recuerdo tu palabra._`,
  ` _${usedPrefix + command} salir → salirte._`,
  ` _${usedPrefix + command} terminar → cancelarla._`
], 18)}
- _A todos les llega la misma palabra por privado, menos a los impostores, que no la saben._ 🤫
- _En cada ronda todos dan una pista sin decir la palabra y después votan a quién sacar._ 🗳️
- _Hay 1 impostor hasta 5 jugadores, 2 hasta 8 y 3 desde 9._ 🕵️
- _Si sacan a todos los impostores, cada inocente se lleva *${economia.impostor.monedasInocentes}* monedas. Si quedan tantos impostores como inocentes, cada impostor se lleva *${economia.impostor.monedasImpostor}*._ 🏆`

const orden = p => p.vivos.map((j, i) => `- _${i + 1}. ${tag(j)}_`).join('\n')

const tuPalabra = (p, jugador) => esImpostor(p, jugador)
  ? `- _*¡Eres el impostor!* No sabes la palabra${p.categoria ? `, pero es de la categoría *${p.categoria}*` : ''}._ 🕵️`
  : `- _Tu palabra es *${p.palabra}*._ 🤫`

function resumen(p) {
  return (p.desempate || p.vivos).map((j, i) => {
    const dichas = p.pistas[j]?.length ? p.pistas[j].join(', ') : 'nada'
    return `- _*${i + 1}.* ${tag(j)}: ${dichas}_`
  }).join('\n')
}

function estado(p, jugador) {
  if (!p.vivos.includes(jugador)) return '_Ya te echaron de la partida, cuando termine el resultado sale en el grupo._ 📊'
  if (p.estado === 'pistas') {
    const turno = actual(p) === jugador ? '- _*¡Te toca!* Escribe tu pista._ ✍️' : `- _Le toca a *${tag(actual(p))}*._ ⏳`
    return `${tuPalabra(p, jugador)}\n- _Ronda *${p.ronda}*. ${quedan(p)}_\n${turno}`
  }
  if (p.estado === 'votacion') return `${tuPalabra(p, jugador)}\n\n${resumen(p)}\n\n- _Escribe el número de quien quieras sacar._ 🗳️`
  return tuPalabra(p, jugador)
}

function cerrar(p) {
  clearTimeout(p.timer)
  p.estado = 'terminada'
  if (vivas(p)) partidas.delete(p.chat)
}

function programarSala(conn, p) {
  clearTimeout(p.timer)
  p.timer = setTimeout(() => {
    if (!vivas(p) || p.estado !== 'sala') return
    cerrar(p)
    decirGrupo(conn, p, '_Se cerró la sala del impostor porque nadie la arrancó._ ⏰')
  }, economia.impostor.sala)
}

function reloj(p, tiempo, alAcabar) {
  clearTimeout(p.timer)
  const vez = ++p.vez
  p.timer = setTimeout(() => {
    if (vivas(p) && p.vez === vez) alAcabar()
  }, tiempo)
}

function sinDijo(lineas, j, autor) {
  return j === autor ? lineas.filter(l => !l.includes(' dijo: ')) : lineas
}

function avisarTurno(conn, p, lineas = [], autor = null) {
  reloj(p, economia.impostor.turno, () => sinPista(conn, p))
  const quien = actual(p)
  return aTodos(conn, p, j => {
    const base = typeof lineas === 'function' ? lineas(j) : lineas
    const turno = j === quien ? '- _*¡Te toca!* Escribe tu pista._ ✍️' : `- _Ahora le toca a *${tag(quien)}*._ ⏳`
    return [...sinDijo(base, j, autor), turno].join('\n').trim()
  })
}

function nuevaRonda(conn, p, lineas) {
  p.estado = 'pistas'
  p.ronda++
  p.turno = 0
  p.votos = {}
  p.desempate = null
  const extra = [
    p.ronda === 1 ? '- _*Empieza la ronda 1.*_ 🔁' : `- _*Empieza la ronda ${p.ronda}.* ${quedan(p)}_ 🔁`,
    '',
    '- _Orden:_',
    orden(p),
    ''
  ]
  return avisarTurno(conn, p, j => [...(typeof lineas === 'function' ? lineas(j) : lineas), ...extra])
}

function siguiente(conn, p, lineas, autor) {
  p.turno++
  if (p.turno >= p.vivos.length) return votacion(conn, p, lineas, autor)
  return avisarTurno(conn, p, lineas, autor)
}

function sinPista(conn, p) {
  if (p.estado !== 'pistas') return
  const jugador = actual(p)
  p.faltas[jugador] = (p.faltas[jugador] ?? 0) + 1
  if (p.faltas[jugador] >= faltasMaximas) {
    p.salieron.push(jugador)
    return sacar(conn, p, jugador, `- _*${tag(jugador)}* no dio pista dos veces seguidas y lo saqué, ${esImpostor(p, jugador) ? '*¡era impostor!*' : 'era inocente'}._ 💤`, false, '- _Te saqué de la partida porque no diste tu pista dos veces seguidas._ 💤')
  }
  return siguiente(conn, p, [`- _*${tag(jugador)}* no dio pista a tiempo._ ⏰`, ''])
}

async function darPista(conn, m, p, jugador, texto) {
  if (actual(p) !== jugador) return m.reply(`_Todavía no te toca, le toca a *${tag(actual(p))}*._ ⏳`)
  const pista = texto.replace(/\s+/g, ' ').trim()
  if (pista.length > largoPista) return m.reply(`_Esa pista es muy larga, máximo *${largoPista}* letras._`)
  const limpia = ` ${limpiar(pista)} `
  if (!esImpostor(p, jugador) && limpia.includes(` ${limpiar(p.palabra)} `)) return m.reply('_¡No puedes decir la palabra! Escribe otra pista._ 🤐')
  ;(p.pistas[jugador] ??= []).push(pista)
  p.faltas[jugador] = 0
  m.react('✅')
  return siguiente(conn, p, [`- _*${tag(jugador)}* dijo: *${pista}*_ 💬`, ''], jugador)
}

function votacion(conn, p, lineas = [], autor = null) {
  p.estado = 'votacion'
  p.votos = {}
  p.cambiaron = []
  p.desempate = null
  reloj(p, economia.impostor.voto, () => contar(conn, p))
  return aTodos(conn, p, j => [
    ...sinDijo(lineas, j, autor),
    `- _*¡Todos hablaron!* Ahora voten a quién sacar en la ronda *${p.ronda}*._ 🗳️`,
    '',
    resumen(p),
    '',
    '- _Escribe el número de quien quieras sacar._',
    `- _Tienen *${tiempoTexto(economia.impostor.voto)}* para votar._ ⏳`
  ].join('\n').trim())
}

async function votar(conn, m, p, jugador, texto) {
  const elegido = (p.desempate || p.vivos)[Number(limpiar(texto)) - 1]
  if (!/^\d{1,2}$/.test(limpiar(texto)) || !elegido) return false
  if (elegido === jugador) {
    await m.reply('_No puedes votarte a ti mismo._')
    return true
  }
  const antes = p.votos[jugador]
  if (antes === elegido) {
    await m.reply(`_Ya votaste por *${tag(elegido)}*._ 🗳️`)
    return true
  }
  if (antes && p.cambiaron.includes(jugador)) {
    await m.reply(`_Ya cambiaste tu voto una vez, tu voto se queda en *${tag(antes)}*._ 🗳️`)
    return true
  }
  if (antes) p.cambiaron.push(jugador)
  p.votos[jugador] = elegido
  await m.reply(antes ? `_Cambiaste tu voto, ahora votas por *${tag(elegido)}*. Ya no lo puedes volver a cambiar._ 🗳️` : `_Votaste por *${tag(elegido)}*. Lo puedes cambiar una sola vez._ 🗳️`)
  if (p.vivos.every(j => p.votos[j])) await contar(conn, p)
  return true
}

function conteo(p) {
  const cuenta = {}
  for (const [quien, por] of Object.entries(p.votos)) if (p.vivos.includes(quien) && p.vivos.includes(por)) cuenta[por] = (cuenta[por] ?? 0) + 1
  return Object.entries(cuenta).sort((a, b) => b[1] - a[1])
}

function ganador(p) {
  if (!impostoresVivos(p).length) return 'inocentes'
  if (impostoresVivos(p).length >= inocentesVivos(p).length) return 'impostores'
  return null
}

function contar(conn, p) {
  if (p.estado !== 'votacion') return
  const votos = conteo(p)
  const detalle = votos.length ? `\n- _Votos: ${enLista(votos.map(([j, n]) => `*${tag(j)}* ${n}`))}._` : ''
  if (!votos.length) return nuevaRonda(conn, p, ['- _Nadie votó, nadie sale esta ronda._ 🤷', ''])
  const empatados = votos.filter(([, n]) => n === votos[0][1]).map(([j]) => j)
  if (empatados.length > 1 && !p.desempate) return desempate(conn, p, empatados, detalle)
  if (empatados.length > 1) {
    const elegido = empatados[Math.floor(Math.random() * empatados.length)]
    return expulsar(conn, p, elegido, `- _Volvieron a empatar, así que la suerte eligió a *${tag(elegido)}*... ${esImpostor(p, elegido) ? '*¡y era impostor!*_ 😱' : 'y era inocente._ 😬'}${detalle}`, '- _Empataron otra vez y la suerte te sacó de la partida._ 🎲')
  }
  const [elegido, n] = votos[0]
  return expulsar(conn, p, elegido, `- _Sacaron a *${tag(elegido)}* con *${n}* voto${n === 1 ? '' : 's'}... ${esImpostor(p, elegido) ? '*¡y era impostor!*_ 😱' : 'y era inocente._ 😬'}${detalle}`, `- _Te sacaron de la partida con *${n}* voto${n === 1 ? '' : 's'}._ 🚪`)
}

function expulsar(conn, p, elegido, aviso, propio) {
  p.desempate = null
  p.historial.push(elegido)
  return sacar(conn, p, elegido, aviso, true, propio)
}

function desempate(conn, p, empatados, detalle) {
  p.votos = {}
  p.cambiaron = []
  p.desempate = empatados
  reloj(p, economia.impostor.voto, () => contar(conn, p))
  return aTodos(conn, p, [
    `- _Hubo empate entre ${enLista(empatados.map(j => `*${tag(j)}*`))}._ 🤝${detalle}`,
    '- _*¡Desempate!* Sin más pistas, voten solo entre ellos._ ⚖️',
    '',
    resumen(p),
    '',
    '- _Escribe el número de quien quieras sacar._',
    '- _Si vuelven a empatar, la suerte decide._ 🎲',
    `- _Tienen *${tiempoTexto(economia.impostor.voto)}* para votar._ ⏳`
  ].join('\n'))
}

const alGrupo = '- _Cuando termine la partida, el resultado sale en el grupo._ 📊'

async function sacar(conn, p, jugador, aviso, porVoto = false, propio = null) {
  const i = p.vivos.indexOf(jugador)
  if (i < 0) return
  p.vivos.splice(i, 1)
  delete p.votos[jugador]
  for (const [quien, por] of Object.entries(p.votos)) if (por === jugador) delete p.votos[quien]
  if (!p.historial.includes(jugador)) p.historial.push(jugador)

  const gana = ganador(p)
  if (gana) return final(conn, p, gana, aviso, propio ? [jugador] : [])
  if (propio) await privado(conn, p, jugador, `${propio}\n${alGrupo}`)

  if (porVoto) return nuevaRonda(conn, p, [aviso, ''])
  if (p.desempate) {
    p.desempate = p.desempate.filter(j => j !== jugador)
    if (p.desempate.length < 2) return nuevaRonda(conn, p, [aviso, ''])
  }
  if (p.estado === 'votacion') {
    if (p.vivos.every(j => p.votos[j])) return contar(conn, p)
    return aTodos(conn, p, [aviso, '', resumen(p), '', '- _Sigue la votación, escribe el número de quien quieras sacar._ 🗳️'].join('\n'))
  }
  if (i > p.turno) return aTodos(conn, p, aviso)
  if (i < p.turno) {
    p.turno--
    return aTodos(conn, p, aviso)
  }
  p.turno--
  return siguiente(conn, p, [aviso, ''])
}

function premio(jugadores, monedas) {
  const ganan = []
  for (const j of jugadores) {
    const u = global.db.data.users[j]
    if (!u) continue
    u.coins += monedas
    u.exp += economia.impostor.exp
    ganan.push(`*${tag(j)}*`)
  }
  if (!ganan.length) return []
  return [`- _${enLista(ganan)} se ${ganan.length > 1 ? 'llevan' : 'lleva'} *${monedas}* monedas y *${economia.impostor.exp}* XP${ganan.length > 1 ? ' cada uno' : ''}._ 🪙`]
}

async function final(conn, p, gana, aviso, extra = []) {
  if (!vivas(p) || p.estado === 'terminada') return
  cerrar(p)
  const varios = p.impostores.length > 1
  const impostores = enLista(p.impostores.map(j => `*${tag(j)}*`))
  const salidos = p.historial.map(j => `${tag(j)} (${esImpostor(p, j) ? 'impostor' : 'inocente'})`)
  const motivo = gana === 'inocentes'
    ? (varios ? '- _Sacaron a todos los impostores._ 🎯' : '- _Sacaron al impostor._ 🎯')
    : varios
      ? `- _Quedaron ${impostoresTexto(impostoresVivos(p).length)} y *${inocentesVivos(p).length}* inocente${inocentesVivos(p).length === 1 ? '' : 's'}, así que ganan los impostores._ 😈`
      : `- _Quedaron ${enLista(p.vivos.map(j => `*${tag(j)}*`))}, así que gana el impostor._ 😈`
  const ganadores = p.jugadores.filter(j => gana === 'inocentes' ? !esImpostor(p, j) : esImpostor(p, j)).filter(j => !p.salieron.includes(j))
  const lineas = [
    '- _*¡Se acabó la partida del impostor!*_ 🕵️',
    `- _La palabra era *${p.palabra}*._`,
    varios ? `- _Los impostores eran ${impostores}._` : `- _El impostor era ${impostores}._`,
    `- _Duró *${p.ronda}* ronda${p.ronda === 1 ? '' : 's'}._ 🔁`,
    salidos.length ? `- _Salieron: ${enLista(salidos)}._` : null,
    motivo,
    '',
    gana === 'inocentes' ? '- _*¡Ganaron los inocentes!*_ 🏆' : `- _*¡${varios ? 'Ganaron los impostores' : 'Ganó el impostor'}!*_ 🏆`,
    ...premio(ganadores, gana === 'inocentes' ? economia.impostor.monedasInocentes : economia.impostor.monedasImpostor)
  ]
  await aTodos(conn, p, `${aviso}\n\n- _Se acabó la partida, ${gana === 'inocentes' ? 'ganaron los inocentes' : varios ? 'ganaron los impostores' : 'ganó el impostor'}. El resultado está en el grupo._ 🏁`, extra)
  await decirGrupo(conn, p, lineas.filter(l => l !== null).join('\n'))
}

async function entrar(conn, m, p, suya, usedPrefix, command) {
  if (!suya && enOtroJuego(m)) return m.reply(`_Ya estás jugando al UNO, termina esa partida o sal con *${usedPrefix}uno salir* para entrar al impostor._ 🎮`)
  if (p && p.estado !== 'sala') {
    return m.reply(suya === p ? '_Ya estás jugando, la partida va por privado._ 📩' : '_Ya hay una partida del impostor en curso en este grupo, espera a que se termine para entrar en la próxima._')
  }
  if (suya && suya !== p) return m.reply('_Ya estás en una partida del impostor en otro grupo, termina esa para poder entrar a otra._')
  if (!p) {
    const nueva = {
      chat: m.chat, usedPrefix, command, creador: m.sender, jugadores: [m.sender], vistos: [m.sender], estado: 'sala',
      palabra: null, impostores: [], vivos: [], salieron: [], historial: [], turno: 0, ronda: 0, pistas: {}, votos: {}, faltas: {}, vez: 0, timer: null
    }
    programarSala(conn, nueva)
    partidas.set(m.chat, nueva)
    return guardarSala(nueva, await m.reply(sala(nueva, `_*${tag(m.sender)}* abrió una sala del impostor._ 🕵️`)))
  }
  if (suya === p) return guardarSala(p, await m.reply(sala(p)))
  if (p.jugadores.length >= maximo) return m.reply(`_¡Sala llena! el límite es de ${maximo} jugadores._`)
  p.jugadores.push(m.sender)
  if (!p.vistos.includes(m.sender)) p.vistos.push(m.sender)
  programarSala(conn, p)
  return guardarSala(p, await m.reply(sala(p, `_*${tag(m.sender)}* se unió a la sala del impostor._ 🕵️`)))
}

async function empezar(conn, m, p, usedPrefix, command, { isAdmin, isOwner }) {
  if (!p) return m.reply(`_¡No hay ninguna sala del impostor abierta! Abre una con *${usedPrefix + command}*._`)
  if (p.estado !== 'sala') return m.reply('_¡La partida del impostor ya estaba empezada!_')
  if (m.sender !== p.creador && !isAdmin && !isOwner) return m.reply(`_¡Solo ${tag(p.creador)} o los admins pueden arrancar la partida!_`)
  if (p.jugadores.length < minimo) return m.reply(`_¡Falta gente! se necesitan al menos ${minimo} jugadores para empezar._`)
  const palabra = elegirSinRepetir(`impostor:${m.chat}`, todasLasPalabras())
  if (!palabra) return m.reply('_No hay palabras guardadas para el impostor._')

  barajar(p.jugadores)
  p.palabra = palabra
  p.categoria = categoriaDe(palabra)
  p.vivos = [...p.jugadores]
  p.impostores = barajar([...p.jugadores]).slice(0, cantidadImpostores(p.jugadores.length))
  const n = p.impostores.length

  await decirGrupo(conn, p, `- _*¡Empezó la partida del impostor!*_ 🕵️\n- _Entre los *${p.jugadores.length}* hay ${impostoresTexto(n)}._\n- _Les mandé su palabra por privado, desde allá se juega._ 📩`)
  const reglas = [
    '',
    '- _Por turnos cada uno escribe aquí una pista sin decir la palabra. Cuando todos hablen, votan a quién sacar._',
    n === 1
      ? '- _Si sacan al impostor ganan los inocentes; si queda él solo con otro jugador, gana el impostor._'
      : '- _Si sacan a todos los impostores ganan los inocentes; si quedan tantos impostores como inocentes, ganan los impostores._',
    `- _Tienen *${tiempoTexto(economia.impostor.turno)}* por turno._ ⏳`,
    ''
  ]
  return nuevaRonda(conn, p, j => [
    tuPalabra(p, j),
    esImpostor(p, j)
      ? (n === 1 ? '- _Escucha las pistas de los demás y finge que sí la sabes._' : `- _Hay ${impostoresTexto(n)} en total, pero no sabes quiénes son los otros. Escucha las pistas y finge que sí la sabes._`)
      : (n === 1 ? '- _Uno de ustedes es el impostor y no la sabe, ¡descúbranlo!_' : `- _Entre ustedes hay ${impostoresTexto(n)} que no la saben, ¡descúbranlos!_`),
    ...reglas
  ])
}

async function terminar(conn, m, p, { isAdmin, isOwner }) {
  if (!p) return m.reply('_¡No hay ninguna partida del impostor en este grupo!_')
  if (m.sender !== p.creador && !isAdmin && !isOwner) return m.reply(`_¡Solo ${tag(p.creador)} o los admins pueden cancelar la partida!_`)
  const eraSala = p.estado === 'sala'
  cerrar(p)
  if (eraSala) return m.reply('_¡Se cerró la sala del impostor!_')
  const quienes = enLista(p.impostores.map(j => `*${tag(j)}*`))
  const texto = `- _¡Se canceló la partida del impostor! Esta vez no hay premio._\n- _La palabra era *${p.palabra}* y ${p.impostores.length > 1 ? `los impostores eran ${quienes}` : `el impostor era ${quienes}`}._`
  await m.reply(texto, { mentions: mencionados(p, texto) })
  return aTodos(conn, p, texto)
}

async function salir(conn, m, p, jugador) {
  if (!m.isGroup || m.chat !== p.chat) await m.reply('_Listo, abandonaste la partida del impostor._')

  if (p.estado === 'sala') {
    p.jugadores.splice(p.jugadores.indexOf(jugador), 1)
    if (!p.jugadores.length) {
      cerrar(p)
      return decirGrupo(conn, p, `_*${tag(jugador)}* abandonó la sala del impostor y quedó vacía, así que la cerré._`)
    }
    if (p.creador === jugador) p.creador = p.jugadores[0]
    return guardarSala(p, await decirGrupo(conn, p, sala(p, `_*${tag(jugador)}* abandonó la sala._`)))
  }

  p.salieron.push(jugador)
  const estaba = p.vivos.includes(jugador)
  p.jugadores.splice(p.jugadores.indexOf(jugador), 1)
  if (!estaba) return
  return sacar(conn, p, jugador, `- _*${tag(jugador)}* abandonó la partida, ${esImpostor(p, jugador) ? '*¡era impostor!*' : 'era inocente'}._ 🏃`)
}

const respuestasSala = {
  unirse: ['unirme', 'unirse', 'me uno', 'yo', 'entro', 'entrar'],
  empezar: palabras.empezar
}

const guardarSala = (p, enviado) => {
  if (p && enviado?.key?.id) (p.salas ??= new Set()).add(enviado.key.id)
  return enviado
}

async function responderSala(conn, m, user) {
  const p = partidas.get(m.chat)
  const id = m.quoted?.key?.id
  if (!p || p.estado !== 'sala' || !id || !m.quoted.key.fromMe || !p.salas?.has(id)) return false
  const op = limpiar(m.text).replace(/[^a-z0-9ñ ]/g, '').trim()
  const accion = Object.keys(respuestasSala).find(k => respuestasSala[k].includes(op))
  if (!accion) return false
  if (!user?.registered) {
    await m.reply(global.messages.registered)
    return true
  }
  conMenciones(m)
  if (accion === 'empezar') await empezar(conn, m, p, p.usedPrefix, p.command, { isAdmin: m.isAdmin, isOwner: m.isOwner })
  else await entrar(conn, m, p, buscar(m).p, p.usedPrefix, p.command)
  return true
}

let handler = async (m, { conn, args, usedPrefix, command, isAdmin, isOwner }) => {
  conMenciones(m)
  const op = limpiar(args[0])
  const { p: suya, jugador } = buscar(m)

  if (!m.isGroup) {
    if (!suya) return m.reply(`_El impostor se arma en un grupo: escribe *${usedPrefix + command}* allá._`)
    if (palabras.salir.includes(op)) return salir(conn, m, suya, jugador)
    if (suya.estado === 'sala') return m.reply('_¡La partida todavía no ha empezado!_')
    return m.reply(estado(suya, jugador))
  }

  const p = partidas.get(m.chat)
  if (palabras.ayuda.includes(op)) return m.reply(panel(usedPrefix, command))
  if (palabras.terminar.includes(op)) return terminar(conn, m, p, { isAdmin, isOwner })
  if (palabras.salir.includes(op)) return suya ? salir(conn, m, suya, jugador) : m.reply('_¡No estás en ninguna partida del impostor!_')
  if (palabras.palabra.includes(op)) {
    if (!suya || suya.estado === 'sala') return m.reply('_¡No estás jugando ninguna partida del impostor!_')
    if (await privado(conn, suya, jugador, estado(suya, jugador))) await m.reply('_Te lo mandé por privado._ 📩')
    return
  }
  if (!op || palabras.unirse.includes(op)) return entrar(conn, m, p, suya, usedPrefix, command)
  return m.reply(panel(usedPrefix, command))
}

handler.before = async (m, { conn, user }) => {
  if (!partidas.size || m.fromMe || !m.text) return false
  if (m.isGroup) return responderSala(conn, m, user)
  const texto = m.text.trim()
  if (!texto || texto.length > 300 || global.config.prefixes.some(x => texto.startsWith(x))) return false
  const { p, jugador } = buscar(m)
  if (!p || !['pistas', 'votacion'].includes(p.estado)) return false
  conMenciones(m)
  if (!p.vivos.includes(jugador)) return false
  if (p.estado === 'pistas') {
    await darPista(conn, m, p, jugador, texto)
    return true
  }
  return votar(conn, m, p, jugador, texto)
}

handler.command = ['impostor']
handler.registered = true
handler.allowPrivate = true
handler.exp = 0

export default handler