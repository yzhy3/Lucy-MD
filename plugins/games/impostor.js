import { tag, formatTime } from '../../lib/simple.js'
import { normalizeJid } from '../../lib/helpers/jid.js'
import { caja, separador } from '../../lib/helpers/caja.js'
import { economia } from '../../lib/economia.js'

const minimo = 3
const maximo = 12
const faltasMaximas = 2

// Categorías detalladas
const categorias = {
  'Objetos de Aseo': ['Cepillo de dientes', 'Jabón de baño', 'Toalla suave', 'Shampoo anticaspa', 'Pasta dental', 'Esponja vegetal', 'Peinilla de madera', 'Desodorante en barra', 'Papel higiénico', 'Perfume francés'],
  'Tecnología y Hogar': ['Teléfono celular', 'Refrigerador', 'Computadora portátil', 'Microondas digital', 'Televisor inteligente', 'Audífonos inalámbricos', 'Lavadora automática', 'Ventilador de pie', 'Cámara fotográfica', 'Consola de videojuegos'],
  'Alimentos y Comidas': ['Hamburguesa doble', 'Pizza con queso', 'Sushi de salmón', 'Tacos mexicanos', 'Helado de chocolate', 'Spaghetti boloñesa', 'Ensalada César', 'Panqueques con miel', 'Sopa caliente', 'Pollo frito crujiente'],
  'Lugares y Espacios': ['Playa tropical', 'Hospital general', 'Escuela primaria', 'Cine de medianoche', 'Avión comercial', 'Supermercado grande', 'Restaurante elegante', 'Gimnasio pesado', 'Estadio de fútbol', 'Zoológico municipal'],
  'Naturaleza y Animales': ['Árbol gigante', 'León de la sabana', 'Delfín rosado', 'Montaña nevada', 'Río caudaloso', 'Océano profundo', 'Cascada tropical', 'Volcán activo', 'Águila real', 'Mariposa monarca'],
  'Profesiones y Oficios': ['Bombero forestal', 'Astronauta espacial', 'Policía de tránsito', 'Doctor cirujano', 'Profesor de escuela', 'Chef de cocina', 'Piloto de avión', 'Pintor artístico', 'Mecánico automotriz', 'Veterinario de animales']
}

const palabras = {
  unirse: ['unirse', 'unirme', 'entrar', 'unir', 'jugar', 'join'],
  empezar: ['empezar', 'iniciar', 'comenzar', 'arrancar', 'start'],
  rol: ['rol', 'palabra', 'cartas', 'mano', 'ver'],
  votar: ['votar', 'voto', 'acusar'],
  salir: ['salir', 'salirme', 'irme', 'abandonar', 'leave'],
  terminar: ['terminar', 'cancelar', 'acabar', 'parar', 'stop'],
  ayuda: ['ayuda', 'help', 'reglas', 'info']
}

const partidas = new Map()

const limpiar = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()
const actual = p => p.jugadores[p.turno]

function buscar(m) {
  const ids = [m.sender, m.key?.remoteJid, m.key?.remoteJidAlt, m.key?.participant, m.key?.participantAlt].map(normalizeJid).filter(Boolean)
  for (const p of partidas.values()) {
    const jugador = p.jugadores.find(j => ids.includes(j))
    if (jugador) return { p, jugador }
  }
  return {}
}

const mencionados = (p, texto) => p.vistos.filter(j => texto.includes(tag(j)))

const decirGrupo = (conn, p, texto) =>
  conn.sendMessage(p.chat, { text: texto, mentions: mencionados(p, texto) }).catch(e => console.error('❌ impostor:', e.message))

async function privado(conn, p, jugador, texto) {
  try {
    await conn.sendMessage(jugador, { text: texto, mentions: mencionados(p, texto) })
    return true
  } catch (e) {
    console.error('❌ impostor:', e.message)
    await decirGrupo(conn, p, `_No le pude escribir por privado a *${tag(jugador)}*, que me escriba algo por privado y use *${p.prefijo}impostor rol*._ 📩`)
    return false
  }
}

function sala(p, encabezado = '') {
  const lista = p.jugadores.map((j, i) => ` _${i + 1}. *${tag(j)}*_${j === p.creador ? ' 👑' : ''}`)
  const pie = [
    `- _Únete con *${p.prefijo}impostor*, de ${minimo} a ${maximo} jugadores._ 🕵️`,
    `- _*${tag(p.creador)}* la arranca con *${p.prefijo}impostor empezar*._ ▶️`,
    '- _El juego es por turnos estrictos y una sola palabra._ 🤫'
  ]
  return `${encabezado ? `${encabezado}\n\n` : ''}${caja(' 🕵️ *<span>EL IMPOSTOR</span>* 🕵️', lista)}\n${pie.join('\n')}`
}

const panel = pre => `${caja(' 🕵️ *<span>EL IMPOSTOR</span>* 🕵️', [
  ` _${pre}impostor → abrir la sala o unirte._`,
  ` _${pre}impostor empezar → arrancar la partida._`,
  ` _${pre}impostor rol → ver tu palabra secreta._`,
  ` _${pre}impostor votar <número> → acusar a alguien._`,
  ` _${pre}impostor salir → salirte._`,
  ` _${pre}impostor terminar → cancelarla._`
], 18)}
- _Cuando sea tu turno, escribe **una sola palabra** por privado o en el grupo para dar tu pista._ 🗣️`

function mandarRol(conn, p, jugador) {
  const rol = p.roles[jugador]
  if (partidas.get(p.chat) !== p || p.estado !== 'jugando' || !rol) return false
  
  const turno = actual(p) === jugador
  const listaJugadoresTexto = p.jugadores.map((j, i) => ` _${i + 1}. *${tag(j)}*${j === jugador ? ' (Tú)' : ''}_`).join('\n')

  const lineas = [
    ` _Categoría: *${p.categoria}*_`,
    separador,
    rol.esImpostor 
      ? ' _Eres el **IMPOSTOR**. No tienes palabra secreta, disimula y da una pista sin ser descubierto._ 🕵️‍♂️'
      : ` _Tu palabra secreta es: **${rol.palabra}**._ 🤫`,
    separador,
    ` _Jugadores:_`,
    listaJugadoresTexto,
    separador,
    turno ? ' _👉 **¡Es tu turno! Escribe una sola palabra para dar tu pista.**_ 🗣️' : ` _⏳ Le toca hablar a *${tag(actual(p))}*._`,
    '- _Para votar escribe: *impostor votar <número>*._ 🗳️'
  ]
  const titulo = turno ? ' 🕵️ *<span>TU TURNO</span>* 🕵️' : ' 🕵️ *<span>TU ROL</span>* 🕵️'
  return privado(conn, p, jugador, caja(titulo, lineas))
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
    decirGrupo(conn, p, '_Se cerró la sala de El Impostor por inactividad._ ⏰')
  }, economia.impostor?.sala || 300000)
}

function reiniciarReloj(conn, p) {
  clearTimeout(p.timer)
  const ronda = ++p.ronda
  p.timer = setTimeout(() => agotado(conn, p, ronda), economia.impostor?.turno || 60000)
}

function avanzar(conn, p) {
  p.turno = (p.turno + 1) % p.jugadores.length
  reiniciarReloj(conn, p)
}

async function anunciarTurno(conn, p, lineas = []) {
  if (partidas.get(p.chat) !== p) return
  const quien = actual(p)
  await decirGrupo(conn, p, [...lineas, `- _Le toca dar su pista a *${tag(quien)}*._ 🗣️`].join('\n'))
  return mandarRol(conn, p, quien)
}

function sacar(p, jugador) {
  const i = p.jugadores.indexOf(jugador)
  if (i < 0) return
  const eraSuTurno = i === p.turno
  delete p.roles[jugador]
  delete p.faltas[jugador]
  p.jugadores.splice(i, 1)
  const n = p.jugadores.length
  if (!n) return
  if (i < p.turno) p.turno--
  else if (eraSuTurno) p.turno = i % n
}

function quitarJugador(conn, p, jugador, lineas) {
  const eraSuTurno = actual(p) === jugador
  sacar(p, jugador)
  if (p.jugadores.length < minimo) {
    cerrar(p)
    lineas.push('- _Se acabó la partida por falta de jugadores._ 🏁')
    return decirGrupo(conn, p, lineas.join('\n'))
  }
  if (!eraSuTurno) return decirGrupo(conn, p, lineas.join('\n'))
  reiniciarReloj(conn, p)
  return anunciarTurno(conn, p, lineas)
}

function agotado(conn, p, ronda) {
  if (partidas.get(p.chat) !== p || p.estado !== 'jugando' || p.ronda !== ronda) return
  const jugador = actual(p)
  const faltas = (p.faltas[jugador] ?? 0) + 1
  if (faltas >= faltasMaximas) return quitarJugador(conn, p, jugador, [`- _Saqué a *${tag(jugador)}* por no dar su pista a tiempo._ 💤`])
  p.faltas[jugador] = faltas
  const lineas = [`- _*${tag(jugador)}* se demoró mucho y se saltó su turno._ ⏰`]
  avanzar(conn, p)
  return anunciarTurno(conn, p, lineas)
}

function terminarPartida(conn, p, impostor, razon) {
  cerrar(p)
  const lineas = [
    `- _¡Partida terminada! ${razon}_ 🏁`,
    `- _El impostor era: *${tag(impostor)}*._ 🕵️‍♂️`
  ]
  return decirGrupo(conn, p, lineas.join('\n'))
}

async function votar(conn, m, p, jugador, indice) {
  if (p.estado !== 'jugando') return m.reply('_La partida no está en curso._ ⏳')
  const acusado = p.jugadores[indice - 1]
  if (!acusado) return m.reply(`_Número inválido, elige un jugador del *1* al *${p.jugadores.length}*._ 🚫`)
  if (acusado === jugador) return m.reply('_No te puedes acusar a ti mismo._ 🚫')

  const rolAcusado = p.roles[acusado]
  const impostor = Object.keys(p.roles).find(j => p.roles[j].esImpostor)

  if (rolAcusado.esImpostor) {
    return terminarPartida(conn, p, impostor, `¡Los inocentes descubrieron al impostor *${tag(acusado)}*!`)
  } else {
    return terminarPartida(conn, p, impostor, `¡Acusaron a *${tag(acusado)}* y era inocente! Gana el impostor.`)
  }
}

async function procesarPista(conn, m, p, jugador, texto) {
  if (actual(p) !== jugador) {
    return m.reply(`_Todavía no es tu turno, le toca a *${tag(actual(p))}*._ ⏳`)
  }

  // Validar que sea una sola palabra (sin espacios múltiples o varias palabras)
  const palabrasTexto = texto.trim().split(/\s+/)
  if (palabrasTexto.length > 1) {
    return m.reply('_¡Regla del juego! Tienes que decir **una sola palabra** como pista._ 🚫')
  }

  p.faltas[jugador] = 0
  if (!m.isGroup) m.react('🗣️')

  const pista = palabrasTexto[0]
  await decirGrupo(conn, p, `- _*${tag(jugador)}* dio su pista: *${pista}*_ 📝`)

  // Avanzar al siguiente turno automáticamente
  avanzar(conn, p)
  return anunciarTurno(conn, p)
}

function entrar(conn, m, p, suya, pre) {
  if (p?.estado === 'jugando') {
    const aviso = suya === p ? '' : '\n- _Ya empezó, espera a que termine._ ⏳'
    return m.reply(`${sala(p)}${aviso}`)
  }
  if (suya && suya !== p) return m.reply('_Ya estás en otra partida activa._ 🕵️')
  if (!p) {
    const nueva = {
      chat: m.chat, prefijo: pre, creador: m.sender, jugadores: [m.sender], vistos: [m.sender], estado: 'sala',
      roles: {}, categoria: '', turno: 0, faltas: {}, ronda: 0, timer: null
    }
    programarSala(conn, nueva)
    partidas.set(m.chat, nueva)
    return m.reply(sala(nueva, `- _*${tag(m.sender)}* abrió una sala de El Impostor._ 🕵️`))
  }
  if (suya === p) return m.reply(sala(p))
  if (p.jugadores.length >= maximo) return m.reply(`_La sala ya está llena._ 🚫`)
  p.jugadores.push(m.sender)
  if (!p.vistos.includes(m.sender)) p.vistos.push(m.sender)
  programarSala(conn, p)
  return m.reply(sala(p, `- _*${tag(m.sender)}* se unió._ 🙋`))
}

async function empezar(conn, m, p, pre, { isAdmin, isOwner }) {
  if (!p) return m.reply(`_No hay ninguna sala abierta, ábrela con *${pre}impostor*._ 🕵️`)
  if (p.estado === 'jugando') return m.reply('_La partida ya empezó._ 🕵️')
  if (m.sender !== p.creador && !isAdmin && !isOwner) return m.reply(`_Solo el creador o los admins pueden arrancar._ 👑`)
  if (p.jugadores.length < minimo) return m.reply(`_Se necesitan al menos ${minimo} jugadores._ 🙋`)

  p.estado = 'jugando'
  
  const keysCat = Object.keys(categorias)
  p.categoria = keysCat[Math.floor(Math.random() * keysCat.length)]
  const listaPalabras = categorias[p.categoria]
  const palabraSecreta = listaPalabras[Math.floor(Math.random() * listaPalabras.length)]

  const indicesBarajados = [...p.jugadores].sort(() => Math.random() - 0.5)
  const impostorId = indicesBarajados[0]

  for (const j of p.jugadores) {
    p.roles[j] = {
      esImpostor: j === impostorId,
      palabra: palabraSecreta
    }
  }

  p.turno = Math.floor(Math.random() * p.jugadores.length)
  reiniciarReloj(conn, p)

  const listaJugadoresTexto = p.jugadores.map((j, i) => ` _${i + 1}. *${tag(j)}*_`).join('\n')

  await decirGrupo(conn, p, `- _¡Arrancó El Impostor!_ 🕵️\n- _Roles enviados por privado. ¡Comiencen a dar sus pistas de una sola palabra en su turno!_ 🤫\n\n${caja(' 🕵️ *<span>ORDEN DE JUGADORES</span>* 🕵️', [listaJugadoresTexto])}\n- _Le toca empezar a *${tag(actual(p))}*._ 🗣️`)
  for (const j of [...p.jugadores]) await mandarRol(conn, p, j)
}

function terminar(m, p, { isAdmin, isOwner }) {
  if (!p) return m.reply('_No hay ninguna partida activa._ 🕵️')
  if (m.sender !== p.creador && !isAdmin && !isOwner) return m.reply(`_Solo el creador o los admins pueden cancelar._ 👑`)
  const eraSala = p.estado === 'sala'
  cerrar(p)
  return m.reply(eraSala ? '_Se cerró la sala._ 🛑' : '_Se canceló la partida._ 🛑')
}

async function salir(conn, m, p, jugador) {
  if (!m.isGroup || m.chat !== p.chat) return m.reply('_Te saliste de la partida._ 🚪')
  if (p.estado !== 'sala') return quitarJugador(conn, p, jugador, [`- _*${tag(jugador)}* abandonó la partida._ 🚪`])
  p.jugadores.splice(p.jugadores.indexOf(jugador), 1)
  if (!p.jugadores.length) {
    cerrar(p)
    return decirGrupo(conn, p, `_*${tag(jugador)}* se salió y la sala quedó vacía._ 🚪`)
  }
  if (p.creador === jugador) p.creador = p.jugadores[0]
  return decirGrupo(conn, p, sala(p, `- _*${tag(jugador)}* se salió._ 🚪`))
}

let handler = async (m, { conn, args, usedPrefix, isAdmin, isOwner }) => {
  const op = limpiar(args[0])
  const { p: suya, jugador } = buscar(m)

  if (!m.isGroup) {
    if (!suya) return m.reply(`_Inicia el juego en un grupo con *${usedPrefix}impostor*._ 🕵️`)
    if (palabras.salir.includes(op)) return salir(conn, m, suya, jugador)
    if (suya.estado !== 'jugando') return m.reply('_La partida no ha empezado._ ⏳')
    if (!op || palabras.rol.includes(op)) return mandarRol(conn, suya, jugador)
    if (palabras.votar.includes(op)) {
      const num = Number(args[1])
      if (!num) return m.reply('_Indica el número del jugador a acusar (ej: *impostor votar 2*)._ 🗳️')
      return votar(conn, m, suya, jugador, num)
    }
    // Si escribe directamente algo por privado en su turno, se toma como su pista de una palabra
    if (suya.estado === 'jugando' && actual(suya) === jugador && args.length > 0 && !['votar', 'rol'].includes(op)) {
      return procesarPista(conn, m, suya, jugador, args.join(' '))
    }
    return m.reply('_Usa *rol* para ver tu palabra o escribe tu pista de una sola palabra._ 🕵️')
  }

  const p = partidas.get(m.chat)
  if (palabras.ayuda.includes(op)) return m.reply(panel(usedPrefix))
  if (palabras.empezar.includes(op)) return empezar(conn, m, p, usedPrefix, { isAdmin, isOwner })
  if (palabras.terminar.includes(op)) return terminar(m, p, { isAdmin, isOwner })
  if (palabras.salir.includes(op)) return suya ? salir(conn, m, suya, jugador) : m.reply('_No estás en ninguna partida._ 🕵️')
  if (palabras.rol.includes(op)) {
    if (suya?.estado !== 'jugando') return m.reply('_No estás jugando._ 🕵️')
    if (await mandarRol(conn, suya, jugador)) return m.reply('_Te mandé tu rol por privado._ 📩')
    return
  }
  if (op === 'votar' || op === 'acusar') {
    if (!p || p.estado !== 'jugando') return m.reply('_No hay partida activa._ 🕵️')
    const num = Number(args[1])
    if (!num) return m.reply('_Escribe el número del jugador (ej: *impostor votar 2*)._ 🗳️')
    return votar(conn, m, p, jugador, num)
  }
  if (!op || palabras.unirse.includes(op)) return entrar(conn, m, p, suya, usedPrefix)
  return m.reply(panel(usedPrefix))
}

// Captura automática de mensajes si es el turno del jugador
handler.before = async (m, { conn }) => {
  if (!partidas.size || m.fromMe || !m.text) return false
  const texto = m.text.trim()
  if (texto.length > 30 || global.config.prefixes?.some(x => texto.startsWith(x))) return false
  const { p, jugador } = buscar(m)
  if (!p || p.estado !== 'jugando') return false
  if (actual(p) !== jugador) return false
  
  return procesarPista(conn, m, p, jugador, texto)
}

handler.command = ['impostor', 'spyfall', 'espia']
handler.registered = true
handler.allowPrivate = true
handler.exp = 0

export default handler