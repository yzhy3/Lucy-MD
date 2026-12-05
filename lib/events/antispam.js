import { advertir } from '../helpers/warns.js'

const limites = [
  { mensajes: 6, ms: 5_000 },
  { mensajes: 15, ms: 30_000 }
]
const ventana = Math.max(...limites.map(l => l.ms))

const historial = new Map()

setInterval(() => {
  const ahora = Date.now()
  for (const [clave, hits] of historial) {
    if (!hits.some(t => ahora - t < ventana)) historial.delete(clave)
  }
}, 60_000).unref()

export default async function antispamEvent(sock, m) {
  try {
    if (!m.isGroup || m.isAdmin || m.isOwner || m.fromMe) return false

    const chat = global.db.data.chats[m.chat]
    if (!chat?.antispam || !m.isBotAdmin) return false

    const clave = m.chat + '|' + m.sender
    const ahora = Date.now()
    const hits = (historial.get(clave) || []).filter(t => ahora - t < ventana)
    hits.push(ahora)

    const esSpam = limites.some(l => hits.filter(t => ahora - t < l.ms).length >= l.mensajes)
    if (!esSpam) {
      historial.set(clave, hits)
      return false
    }

    historial.delete(clave)
    await advertir(sock, m, chat, {
      who: m.pn(m.sender),
      target: m.key.participant || m.sender,
      reason: 'spam'
    })
    return true
  } catch (e) {
    console.error('❌ Error antispam:', e)
    return false
  }
}
