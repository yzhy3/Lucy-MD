import http from 'http'
import https from 'https'
import chalk from 'chalk'
import { DisconnectReason, fetchLatestBaileysVersion, fetchLatestWaWebVersion } from '@whiskeysockets/baileys'

const limiteCabeceras = 128 * 1024

function conLimite(args) {
  const i = args.findIndex(a => a && typeof a === 'object' && !(a instanceof URL))
  if (i >= 0) {
    if (args[i].maxHeaderSize === undefined) args[i] = { ...args[i], maxHeaderSize: limiteCabeceras }
    return args
  }
  args.splice(typeof args[0] === 'string' || args[0] instanceof URL ? 1 : 0, 0, { maxHeaderSize: limiteCabeceras })
  return args
}

for (const modulo of [http, https]) {
  for (const metodo of ['request', 'get']) {
    const original = modulo[metodo]
    modulo[metodo] = function (...args) {
      return original.apply(this, conLimite(args))
    }
  }
}

const esperas = [5_000, 15_000, 60_000, 5 * 60_000, 15 * 60_000]
const tiempoEstable = 60_000

let fallos = 0
let conectadoDesde = 0

const textoEspera = ms => ms >= 60_000 ? `${ms / 60_000} min` : `${ms / 1000} s`

export const siguienteEspera = () => esperas[Math.min(fallos++, esperas.length - 1)]

export async function versionWhatsApp() {
  const web = await fetchLatestWaWebVersion({ signal: AbortSignal.timeout(10_000) })
  if (web.isLatest) return web.version
  const lista = await Promise.race([
    fetchLatestBaileysVersion().catch(() => null),
    new Promise(r => setTimeout(r, 10_000))
  ])
  return lista?.isLatest ? lista.version : web.version
}

export function alConectar() {
  conectadoDesde = Date.now()
}

export async function avisarReinicio(sock) {
  const r = global.db.data?.reinicio
  if (!r) return
  delete global.db.data.reinicio
  const segundos = Math.round((Date.now() - r.hora) / 1000)
  if (segundos > 600) return
  await sock.sendMessage(r.chat, { text: `_Bot reiniciado correctamente en *${segundos}s*._ ✅`, edit: r.key }).catch(() => {})
}

export function alCerrar(code, vinculado = true) {
  if (conectadoDesde && Date.now() - conectadoDesde >= tiempoEstable) fallos = 0
  conectadoDesde = 0

  if (code === DisconnectReason.connectionReplaced) {
    return { espera: null, mensaje: chalk.red('Hay otra copia del bot abierta con esta misma sesión (440). Esta deja de reconectar para no pelearse con la otra. ⚠️') }
  }

  if (code === DisconnectReason.loggedOut) {
    fallos = 0
    return { espera: 3000, borrarSesion: true, mensaje: chalk.red('Sesión cerrada desde el celular. Se borra ./auth y hay que vincular otra vez. 🔒') }
  }

  if (code === DisconnectReason.restartRequired && !fallos) {
    fallos++
    return { espera: 0 }
  }

  const espera = vinculado ? siguienteEspera() : 3000
  const cuando = textoEspera(espera)
  const avisos = {
    402: chalk.red(`WhatsApp suspendió el número por un tiempo (402). Reintento en ${cuando}... ⏳`),
    403: chalk.red(`WhatsApp bloqueó esta sesión (403), revisa el número en el celular. Reintento en ${cuando}... ⚠️`),
    405: chalk.yellow(`WhatsApp rechazó la versión del bot por vieja (405). Busco la nueva y reintento en ${cuando}... 🔄`)
  }
  return { espera, mensaje: avisos[code] || chalk.yellow(`Conexión cerrada (${code ?? 'desconocido'}), reconectando en ${cuando}... 🔄`) }
}

const maxEnviados = 2000
const maxReintentos = 5000
const duracionReintento = 60 * 60_000

const enviados = new Map()
const reintentos = new Map()

function guardar(id, mensaje) {
  if (!id || !mensaje) return
  enviados.delete(id)
  enviados.set(id, mensaje)
  if (enviados.size > maxEnviados) enviados.delete(enviados.keys().next().value)
}

export const getMessage = async key => enviados.get(key?.id)

export function guardarLoQueEnvia(sock) {
  const enviar = sock.sendMessage
  sock.sendMessage = async (...args) => {
    const enviado = await enviar(...args)
    guardar(enviado?.key?.id, enviado?.message)
    return enviado
  }

  const retransmitir = sock.relayMessage
  sock.relayMessage = async (jid, mensaje, opciones) => {
    const id = await retransmitir(jid, mensaje, opciones)
    guardar(id, mensaje)
    return id
  }
}

export const contadorReintentos = {
  get: key => {
    const r = reintentos.get(key)
    if (r && Date.now() < r.hasta) return r.valor
    reintentos.delete(key)
  },
  set: (key, valor) => {
    reintentos.delete(key)
    reintentos.set(key, { valor, hasta: Date.now() + duracionReintento })
    if (reintentos.size > maxReintentos) reintentos.delete(reintentos.keys().next().value)
  },
  del: key => {
    reintentos.delete(key)
  },
  flushAll: () => {
    reintentos.clear()
  }
}
