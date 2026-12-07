import { tag, formatTime } from '../../lib/simple.js'
import { normalizeJid } from '../../lib/helpers/jid.js'
import { caja, separador } from '../../lib/helpers/caja.js'
import { economia } from '../../lib/economia.js'

const minimo = 2
const maximo = 10
const cartasIniciales = 7
const faltasMaximas = 2

const colores = { rojo: '🟥', amarillo: '🟨', verde: '🟩', azul: '🟦' }
const valores = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'salta', 'reversa', '+2']
const nombres = { salta: 'Saltar', reversa: 'Reversa', comodin: 'Comodín' }
const ordenColor = [...Object.keys(colores), null]
const ordenValor = [...valores, 'comodin', '+4']

const sinonimosColor = {
  rojo: 'rojo', roja: 'rojo', r: 'rojo', '🟥': 'rojo',
  amarillo: 'amarillo', amarilla: 'amarillo', am: 'amarillo', '🟨': 'amarillo',
  verde: 'verde', v: 'verde', '🟩': 'verde',
  azul: 'azul', az: 'azul', '🟦': 'azul'
}

const palabras = {
  comer: ['comer', 'como', 'robar', 'robo', 'tomar', 'sacar', 'c'],
  pasar: ['pasar', 'paso', 'p'],
  cartas: ['cartas', 'mano'],
  mesa: ['mesa', 'ver', 'estado'],
  unirse: ['unirse', 'unirme', 'entrar', 'unir', 'jugar', 'join'],
  empezar: ['empezar', 'iniciar', 'comenzar', 'arrancar', 'start'],
  salir: ['salir', 'salirme', 'irme', 'abandonar', 'leave'],
  terminar: ['terminar', 'cancelar', 'acabar', 'parar', 'stop', 'cerrar'],
  ayuda: ['ayuda', 'help', 'reglas', 'info']
}

const partidas = new Map()

const limpiar = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()
const carta = c => `${c.color ? colores[c.color] : '🌈'} *${nombres[c.valor] ?? c.valor}*`
const enMano = c => /^\d$/.test(c.valor) ? `${colores[c.color]} ${c.valor}` : carta(c)
const cuantas = n => `*${n}* carta${n === 1 ? '' : 's'}`
const enLista = xs => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs.join('')
const juntar = lineas => lineas.length > 1 ? lineas.join('\n') : lineas.join('').replace(/^- /, '')
const actual = p => p.jugadores[p.turno]
const arriba = p => p.descarte.at(-1)
const enMesa = p => arriba(p).color ? carta(arriba(p)) : `${carta(arriba(p))} (${colores[p.color]} ${p.color})`
const sePuede = (p, c) => !c.color || c.color === p.color || c.valor === arriba(p).valor
const vuelta = (p, desde, pasos) => {
  const n = p.jugadores.length
  return (((desde + p.sentido * pasos) % n) + n) % n
}
const siguiente = (p, pasos = 1) => vuelta(p, p.turno, pasos)
const ordenar = mano => mano.sort((a, b) =>
  ordenColor.indexOf(a.color) - ordenColor.indexOf(b.color) || ordenValor.indexOf(a.valor) - ordenValor.indexOf(b.valor))

function queSirve(p) {
  const c = arriba(p)
  const opciones = [`${colores[p.color]} ${p.color}`]
  if (c.color) opciones.push(`un *${nombres[c.valor] ?? c.valor}*`)
  return `${opciones.join(', ')} o un comodín`
}

function barajar(cartas) {
  for (let i = cartas.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = cartas[i]
    cartas[i] = cartas[j]
    cartas[j] = t
  }
  return cartas
}

function mazoNuevo() {
  const mazo = []
  for (const color of Object.keys(colores)) {
    for (const valor of valores) {
      mazo.push({ color, valor })
      if (valor !== '0') mazo.push({ color, valor })
    }
  }
  for (let i = 0; i < 4; i++) mazo.push({ color: null, valor: 'comodin' }, { color: null, valor: '+4' })
  return barajar(mazo)
}

function robar(p, jugador, cantidad) {
  const nuevas = []
  for (let i = 0; i < cantidad; i++) {
    if (!p.mazo.length && p.descarte.length > 1) {
      const encima = p.descarte.pop()
      p.mazo = barajar(p.descarte)
      p.descarte = [encima]
    }
    const c = p.mazo.pop()
    if (!c) break
    p.manos[jugador].push(c)
    nuevas.push(c)
  }
  ordenar(p.manos[jugador])
  return nuevas
}

function buscar(m) {
  const ids = [m.sender, m.key?.remoteJid, m.key?.remoteJidAlt, m.key?.participant, m.key?.participantAlt].map(normalizeJid).filter(Boolean)
  for (const p of partidas.values()) {
    const jugador = p.jugadores.find(j => ids.includes(j))
    if (jugador) return { p, jugador }
  }
  return {}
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
  conn.sendMessage(p.chat, { text: texto, mentions: mencionados(p, texto) }).catch(e => console.error('❌ uno:', e.message))

async function privado(conn, p, jugador, texto) {
  try {
    await conn.sendMessage(jugador, { text: texto, mentions: mencionados(p, texto) })
    return true
  } catch (e) {
    console.error('❌ uno:', e.message)
    await decirGrupo(conn, p, `_No le pude escribir por privado a ${tag(jugador)}, que me escriba algo por privado y use *${p.comando} cartas*._ 📩`)
    return false
  }
}

function sala(p, encabezado = '') {
  const llena = p.jugadores.length >= maximo
  const pie = llena
    ? [`_Sala llena, ${tag(p.creador)} arranca con *${p.comando} empezar*._`, '_Las cartas les llegan por privado y desde allá se juega._']
    : [`_Únete con *${p.comando}*, pueden jugar de ${minimo} a ${maximo}._`]
  if (p.jugadores.length === 1) pie.push(`_${tag(p.creador)} la arranca con *${p.comando} empezar*._`, '_Las cartas les llegan por privado y desde allá se juega._')
  const guion = pie.length > 1 ? '- ' : ''
  const partes = [
    encabezado && guion + encabezado,
    p.jugadores.length > 1 && p.jugadores.map((j, i) => `- _${i + 1}. ${tag(j)}_${j === p.creador ? ' 👑' : ''}`).join('\n'),
    pie.map(l => guion + l).join('\n')
  ]
  return partes.filter(Boolean).join('\n\n')
}

function mesa(p) {
  const orden = p.jugadores.map((_, k) => p.jugadores[vuelta(p, p.turno, k)])
  return caja(' 🎴 *「 UNO 」* 🎴', [
    ` _En la mesa: ${enMesa(p)}_`,
    ` _Mazo: ${cuantas(p.mazo.length)}_ 🎴`,
    separador,
    ...orden.map((j, k) => ` _${tag(j)}: ${cuantas(p.manos[j].length)}_${k ? '' : ' 👈'}`)
  ])
}

const panel = pre => `${caja(' 🎴 *「 UNO 」* 🎴', [
  ` _${pre} → abrir la sala o unirte._`,
  ` _${pre} empezar → arrancar la partida._`,
  ` _${pre} mesa → ver cómo va._`,
  ` _${pre} cartas → te mando tus cartas._`,
  ` _${pre} salir → salirte._`,
  ` _${pre} terminar → cancelarla._`
], 18)}
- _En tu turno escríbeme por privado el número de la carta (*3*), número y color si es comodín (*5 azul*), *comer* o *pasar*._ 🎴
- _Gana quien se quede sin cartas y se lleva *${economia.uno.monedasPorJugador}* monedas por cada jugador (una vez cada *${formatTime(economia.uno.espera)}*)._ 🏆`

function mandarMano(conn, p, jugador) {
  const mano = p.manos[jugador]
  if (partidas.get(p.chat) !== p || p.estado !== 'jugando' || !mano) return false
  const turno = actual(p) === jugador
  const sirve = c => turno && (p.robada ? c === p.robada : sePuede(p, c))
  const repetido = turno && !p.robada && p.explicados.includes(jugador)
  const lineas = [
    ` _En la mesa: ${enMesa(p)}_`,
    repetido ? ` _Mazo: ${cuantas(p.mazo.length)}_ 🎴` : '',
    separador,
    ' _Tus cartas:_',
    separador,
    ...mano.map((c, i) => ` _${i + 1}. ${enMano(c)}_${sirve(c) ? ' ✅' : ''}`)
  ].filter(Boolean)
  let pie
  if (!turno) pie = [`- _Le toca a *${tag(actual(p))}*, te aviso cuando sea tu turno._ ⏳`]
  else if (p.robada) pie = [`- _Ya comiste, tira la *${mano.indexOf(p.robada) + 1}* o escribe *pasar*._`]
  else if (repetido) {
    const despues = p.jugadores[siguiente(p)]
    pie = ['- _Escribe *Comer* para agarrar una carta_', '- _Escribe *Paso* para pasar la mano_', `- _Después de ti sigue *${tag(despues)}*, tiene ${cuantas(p.manos[despues].length)}._`]
  }
  else {
    p.explicados.push(jugador)
    const despues = p.jugadores[siguiente(p)]
    const comodin = mano.findIndex(c => !c.color) + 1
    pie = [
      '- _Escribe el número de la carta que vas a tirar._',
      comodin ? `- _Si es comodín, pon también el color, por ejemplo *${comodin} azul*._` : '',
      '- _Si no tienes cómo tirar, escribe *comer*._',
      `- _Después de ti sigue *${tag(despues)}*, que tiene ${cuantas(p.manos[despues].length)}._`
    ].filter(Boolean)
  }
  return privado(conn, p, jugador, [caja(null, lineas), ...pie].join('\n'))
}

function cerrar(p) {
  clearTimeout(p.timer)
  p.estado = 'terminada'
  if (partidas.get(p.chat) === p) partidas.delete(p.chat)
}

function programarSala(conn, p) {
  clearTimeout(p.timer)
  p.timer = setTimeout(() => {
    if (partidas.get(p.chat) !== p || p.estado !== 'sala') return
    cerrar(p)
    decirGrupo(conn, p, '_Se cerró la sala de UNO porque nadie la arrancó._ ⏰')
  }, economia.uno.sala)
}

function reiniciarReloj(conn, p) {
  clearTimeout(p.timer)
  const ronda = ++p.ronda
  p.timer = setTimeout(() => agotado(conn, p, ronda), economia.uno.turno)
}

function avanzar(conn, p, pasos = 1) {
  p.turno = siguiente(p, pasos)
  p.robada = null
  p.pendiente = null
  reiniciarReloj(conn, p)
}

async function anunciarTurno(conn, p, lineas) {
  if (partidas.get(p.chat) !== p) return
  const quien = actual(p)
  await decirGrupo(conn, p, [...lineas, `- _Le toca a ${tag(quien)}, en la mesa: ${enMesa(p)}._ 👈`].join('\n'))
  return mandarMano(conn, p, quien)
}

function premio(jugador, cantidad) {
  const u = global.db.data.users[jugador]
  if (!u) return ''
  const falta = economia.uno.espera - (Date.now() - (u.lastUno || 0))
  if (falta > 0) return `- _Esta vez no hay premio, podrá volver a ganar monedas con el UNO en *${formatTime(falta)}*._ ⏳`
  const monedas = economia.uno.monedasPorJugador * cantidad
  u.coins += monedas
  u.exp += economia.uno.exp
  u.lastUno = Date.now()
  return `- _Se lleva *${monedas}* monedas y *${economia.uno.exp}* XP._ 🪙`
}

function ganar(conn, p, jugador, lineas) {
  cerrar(p)
  const resto = p.jugadores.filter(j => j !== jugador).map(j => `${tag(j)} con ${cuantas(p.manos[j].length)}`)
  lineas.push(`- _*¡${tag(jugador)}* ganó el UNO!_ 🏆\n`, premio(jugador, p.jugadores.length), `- _Así quedaron: ${enLista(resto)}._ 🃏`)
  return decirGrupo(conn, p, lineas.filter(Boolean).join('\n'))
}

function sacar(p, jugador) {
  const i = p.jugadores.indexOf(jugador)
  if (i < 0) return
  const eraSuTurno = i === p.turno
  p.mazo.unshift(...p.manos[jugador])
  delete p.manos[jugador]
  delete p.faltas[jugador]
  p.jugadores.splice(i, 1)
  const n = p.jugadores.length
  if (!n) return
  if (i < p.turno) p.turno--
  else if (eraSuTurno) p.turno = p.sentido === 1 ? i % n : (i - 1 + n) % n
}

function quitarJugador(conn, p, jugador, lineas) {
  const eraSuTurno = actual(p) === jugador
  sacar(p, jugador)
  if (p.jugadores.length < minimo) {
    cerrar(p)
    const queda = p.jugadores[0]
    lineas.push(queda ? `- _*${tag(queda)}* se quedó sin rivales, se acabó el UNO sin premio._ 🏁` : '- _Se acabó el UNO._ 🏁')
    return decirGrupo(conn, p, juntar(lineas))
  }
  if (!eraSuTurno) return decirGrupo(conn, p, juntar(lineas))
  p.robada = null
  p.pendiente = null
  reiniciarReloj(conn, p)
  return anunciarTurno(conn, p, lineas)
}

function agotado(conn, p, ronda) {
  if (partidas.get(p.chat) !== p || p.estado !== 'jugando' || p.ronda !== ronda) return
  const jugador = actual(p)
  const faltas = (p.faltas[jugador] ?? 0) + 1
  if (faltas >= faltasMaximas) return quitarJugador(conn, p, jugador, [`- _${tag(jugador)} fue expulsado del UNO porque no jugó._ 💤`])
  p.faltas[jugador] = faltas
  const lineas = [p.robada
    ? `- _*${tag(jugador)}* se demoró mucho y pasó._ ⏰`
    : `- _*${tag(jugador)}* se demoró mucho y se comió una carta._ ⏰`]
  if (!p.robada) robar(p, jugador, 1)
  avanzar(conn, p)
  return anunciarTurno(conn, p, lineas)
}

async function tirar(conn, m, p, jugador, indice, textoColor) {
  const mano = p.manos[jugador]
  const c = mano[indice - 1]
  if (!c) return m.reply(`_No tienes la carta *${indice}*, escribe un número del *1* al *${mano.length}*._`)
  if (p.robada && c !== p.robada) return m.reply(`_Ya comiste, solo puedes tirar la *${mano.indexOf(p.robada) + 1}* o escribir *pasar*._`)
  if (!sePuede(p, c)) return m.reply(`_Esa carta no se puede, tiene que ser ${queSirve(p)}._`)
  const color = c.color ?? sinonimosColor[textoColor]
  if (!color) {
    p.pendiente = c
    return m.reply('_¿De qué color? Escribe *rojo*, *azul*, *verde* o *amarillo*._ 🌈')
  }

  mano.splice(mano.indexOf(c), 1)
  p.descarte.push(c)
  p.color = color
  p.faltas[jugador] = 0
  if (!m.isGroup) m.react('🎴')
  const lineas = [`- _*${tag(jugador)}* tiró ${carta(c)}${c.color ? '' : ` y eligió ${colores[color]} *${color}*`}._ 🎴`]
  if (!mano.length) return ganar(conn, p, jugador, lineas)
  if (mano.length === 1) lineas.push(`- _*¡${tag(jugador)}* dice UNO!_ ☝️`)

  const victima = p.jugadores[siguiente(p)]
  let pasos = 1
  if (c.valor === 'reversa' && p.jugadores.length > 2) {
    p.sentido *= -1
    lineas.push('- _Ahora el turno va al revés._ 🔄')
  } else if (c.valor === 'reversa' || c.valor === 'salta') {
    pasos = 2
    lineas.push(`- _*${tag(victima)}* pierde el turno._ 🚫`)
  } else if (c.valor === '+2' || c.valor === '+4') {
    const n = Number(c.valor)
    robar(p, victima, n)
    pasos = 2
    lineas.push(`- _*${tag(victima)}* se come *${n}* cartas y pierde el turno._ 😵`)
  }
  avanzar(conn, p, pasos)
  return anunciarTurno(conn, p, lineas)
}

async function comer(conn, m, p, jugador) {
  const mano = p.manos[jugador]
  if (p.robada) return m.reply(`_Ya comiste, tira la *${mano.indexOf(p.robada) + 1}* o escribe *pasar*._ 🃏`)
  p.pendiente = null
  p.faltas[jugador] = 0
  const [c] = robar(p, jugador, 1)
  if (!c) {
    avanzar(conn, p)
    return anunciarTurno(conn, p, [`- _Ya no quedan cartas para comer, ${tag(jugador)} pasa._ 🃏`])
  }
  const i = mano.indexOf(c) + 1
  if (sePuede(p, c)) {
    p.robada = c
    reiniciarReloj(conn, p)
    const como = c.color ? `*${i}*` : `*${i}* y el color (por ejemplo *${i} azul*)`
    const enviado = await privado(conn, p, jugador, `- _Te salió ${carta(c)} y sí puedes tirarla._\n- _Escribe ${como} para tirarla, o *pasar* para quedártela._`)
    if (enviado && m.isGroup) await m.reply('_Te mandé por privado la carta que te salió._ 📩')
    return
  }
  avanzar(conn, p)
  await privado(conn, p, jugador, `_Te salió ${carta(c)}, no la puedes tirar, así que pasas._ 🃏`)
  return anunciarTurno(conn, p, [`- _*${tag(jugador)}* comió una carta._ 🃏`])
}

function pasar(conn, m, p, jugador) {
  if (!p.robada) return m.reply('_Antes de pasar tienes que comer una carta, escribe *comer*._ 🃏')
  p.faltas[jugador] = 0
  avanzar(conn, p)
  if (!m.isGroup) m.react('👌')
  return anunciarTurno(conn, p, [`- _*${tag(jugador)}* comió una carta y pasó._ 🃏`])
}

async function mover(conn, m, p, jugador, texto) {
  const t = limpiar(texto)
  const [, numero, extra] = t.match(/^(\d{1,3})(?: (\S+))?$/) || []
  let accion = null
  if (numero && (!extra || sinonimosColor[extra])) accion = 'tirar'
  else if (palabras.comer.includes(t)) accion = 'comer'
  else if (palabras.pasar.includes(t)) accion = 'pasar'
  else if (sinonimosColor[t] && p.pendiente && actual(p) === jugador) accion = 'color'
  else if (!m.isGroup && [...palabras.cartas, ...palabras.mesa].includes(t)) accion = 'ver'
  if (!accion) return false

  if (accion === 'ver') await mandarMano(conn, p, jugador)
  else if (actual(p) !== jugador) await m.reply(`_Todavía no te toca, le toca a ${tag(actual(p))}._ ⏳`)
  else if (accion === 'tirar') await tirar(conn, m, p, jugador, Number(numero), extra)
  else if (accion === 'color') await tirar(conn, m, p, jugador, p.manos[jugador].indexOf(p.pendiente) + 1, t)
  else if (accion === 'comer') await comer(conn, m, p, jugador)
  else await pasar(conn, m, p, jugador)
  return true
}

function entrar(conn, m, p, suya, pre) {
  if (p?.estado === 'jugando') {
    return m.reply(suya === p ? mesa(p) : '_Ya hay una partida de UNO en curso en este grupo, espera a que se termine para poder entrar en la próxima._')
  }
  if (suya && suya !== p) return m.reply('_Ya estás en una partida de UNO en otro grupo, termina esa partida para poder entrar a otra._')
  if (!p) {
    const nueva = {
      chat: m.chat, comando: pre, creador: m.sender, jugadores: [m.sender], vistos: [m.sender], estado: 'sala',
      manos: {}, mazo: [], descarte: [], color: null, sentido: 1, turno: 0, robada: null, pendiente: null, faltas: {}, explicados: [], ronda: 0, timer: null
    }
    programarSala(conn, nueva)
    partidas.set(m.chat, nueva)
    return m.reply(sala(nueva, `_*${tag(m.sender)}* abrió una sala de UNO._ 🎴`))
  }
  if (suya === p) return m.reply(sala(p))
  if (p.jugadores.length >= maximo) return m.reply(`_¡Sala llena! el límite es de ${maximo} jugadores._`)
  p.jugadores.push(m.sender)
  if (!p.vistos.includes(m.sender)) p.vistos.push(m.sender)
  programarSala(conn, p)
  return m.reply(sala(p, `_*${tag(m.sender)}* se unió a la sala de UNO._ 🎴`))
}

async function empezar(conn, m, p, pre, { isAdmin, isOwner }) {
  if (!p) return m.reply(`_¡No hay ninguna sala de UNO abierta! Abre una con *${pre}*._`)
  if (p.estado === 'jugando') return m.reply('_¡La partida de UNO ya estaba empezada!_')
  if (m.sender !== p.creador && !isAdmin && !isOwner) return m.reply(`_¡Solo ${tag(p.creador)} o los admins pueden arrancar la partida!_`)
  if (p.jugadores.length < minimo) return m.reply(`_¡Falta gente! se necesitan al menos ${minimo} jugadores para empezar._`)

  p.estado = 'jugando'
  barajar(p.jugadores)
  p.mazo = mazoNuevo()
  for (const j of p.jugadores) {
    p.manos[j] = []
    robar(p, j, cartasIniciales)
  }
  let primera = p.mazo.pop()
  while (!/^\d$/.test(primera.valor)) {
    p.mazo.unshift(primera)
    primera = p.mazo.pop()
  }
  p.descarte = [primera]
  p.color = primera.color
  reiniciarReloj(conn, p)

  await decirGrupo(conn, p, `${mesa(p)}\n- _Empieza ${tag(actual(p))}._ 👈`)
  for (const j of [...p.jugadores]) await mandarMano(conn, p, j)
}

function terminar(m, p, { isAdmin, isOwner }) {
  if (!p) return m.reply('_¡No hay ninguna partida de UNO en este grupo!_')
  if (m.sender !== p.creador && !isAdmin && !isOwner) return m.reply(`_¡Solo ${tag(p.creador)} o los admins pueden cancelar la partida!_`)
  const eraSala = p.estado === 'sala'
  cerrar(p)
  return m.reply(eraSala ? '_¡Se cerró la sala de UNO exitosamente!_' : '_¡Se canceló la partida de UNO! Esta vez no hay premio._')
}

async function salir(conn, m, p, jugador) {
  if (!m.isGroup || m.chat !== p.chat) await m.reply('_Listo, abandonaste el UNO._')
  if (p.estado !== 'sala') return quitarJugador(conn, p, jugador, [`- _*${tag(jugador)}* abandonó la sala de UNO._`])
  p.jugadores.splice(p.jugadores.indexOf(jugador), 1)
  if (!p.jugadores.length) {
    cerrar(p)
    return decirGrupo(conn, p, `_*${tag(jugador)}* abandonó la sala de UNO y quedó vacía, así que la cerré._`)
  }
  if (p.creador === jugador) p.creador = p.jugadores[0]
  return decirGrupo(conn, p, sala(p, `_*${tag(jugador)}* abandonó de la sala._`))
}

let handler = async (m, { conn, args, usedPrefix, command, isAdmin, isOwner }) => {
  const pre = usedPrefix + command
  conMenciones(m)
  const op = limpiar(args[0])
  const { p: suya, jugador } = buscar(m)

  if (!m.isGroup) {
    if (!suya) return m.reply(`_El UNO se arma en un grupo: escribe *${pre}* allá._`)
    if (palabras.salir.includes(op)) return salir(conn, m, suya, jugador)
    if (suya.estado !== 'jugando') return m.reply('_¡La partida todavía no ha empezado!_')
    if (!op) return mandarMano(conn, suya, jugador)
    if (await mover(conn, m, suya, jugador, args.join(' '))) return
    return m.reply('_Escribe el número de la carta, *comer* o *pasar*._')
  }

  const p = partidas.get(m.chat)
  if (palabras.ayuda.includes(op)) return m.reply(panel(pre))
  if (palabras.empezar.includes(op)) return empezar(conn, m, p, pre, { isAdmin, isOwner })
  if (palabras.terminar.includes(op)) return terminar(m, p, { isAdmin, isOwner })
  if (palabras.salir.includes(op)) return suya ? salir(conn, m, suya, jugador) : m.reply('_¡No estás en ninguna partida de UNO!_')
  if (palabras.cartas.includes(op)) {
    if (suya?.estado !== 'jugando') return m.reply('_¡No estás jugando ninguna partida de UNO!_')
    if (await mandarMano(conn, suya, jugador)) await m.reply('_Te mandé tus cartas por privado._')
    return
  }
  if (palabras.mesa.includes(op)) {
    if (!p) return m.reply(`_¡No hay ninguna partida de UNO en este grupo! Abre una con *${pre}*._`)
    return m.reply(p.estado === 'sala' ? sala(p) : mesa(p))
  }
  if (!op || palabras.unirse.includes(op)) return entrar(conn, m, p, suya, pre)
  return m.reply(panel(pre))
}

handler.before = async (m, { conn }) => {
  if (!partidas.size || m.fromMe || !m.text) return false
  const texto = m.text.trim()
  if (texto.length > 20 || global.config.prefixes.some(x => texto.startsWith(x))) return false
  const { p, jugador } = buscar(m)
  if (!p || p.estado !== 'jugando') return false
  if (m.isGroup && (m.chat !== p.chat || actual(p) !== jugador)) return false
  conMenciones(m)
  return mover(conn, m, p, jugador, texto)
}

handler.command = ['uno']
handler.registered = true
handler.allowPrivate = true
handler.exp = 0

export default handler