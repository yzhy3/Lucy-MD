import axios from 'axios'
import { initChat } from '../database.js'
import { jidFromEvent, jidNumber } from '../helpers/jid.js'
import { defaultProfilePic } from '../helpers/caja.js'
import { getGroupMetadata } from '../permissions.js'
import { botCallado } from '../features.js'

const API_BASE = 'https://marin-api.cc.cd'
const API_KEY = 'marin-api'

// Caché en memoria: guarda JID / LID / número -> Nombre de WhatsApp
const whatsappNameCache = new Map()
const boundSockets = new WeakSet()

function saveName(idOrJid, name) {
  if (!idOrJid || !name) return
  const cleanName = String(name).trim()
  if (!cleanName || cleanName.endsWith('@lid') || cleanName.endsWith('@s.whatsapp.net')) return
  if (/^\+?\d{7,16}$/.test(cleanName.replace(/\s+/g, ''))) return
  
  const str = String(idOrJid).trim()
  whatsappNameCache.set(str, cleanName)
  const base = str.split('@')[0].split(':')[0]
  if (base) whatsappNameCache.set(base, cleanName)
}

function bindNameListeners(sock) {
  if (!sock?.ev || boundSockets.has(sock)) return
  boundSockets.add(sock)
  
  // 1. Guarda pushName cada vez que alguien manda un mensaje en cualquier chat/grupo
  sock.ev.on('messages.upsert', ({ messages = [] }) => {
    for (const m of messages) {
      const sender = m?.key?.participant || m?.key?.remoteJid
      if (sender && m?.pushName) saveName(sender, m.pushName)
      if (m?.key?.participantAlt && m?.pushName) saveName(m.key.participantAlt, m.pushName)
    }
  })
  
  // 2. Guarda nombres cuando se sincronizan o actualizan contactos
  sock.ev.on('contacts.upsert', (contacts = []) => {
    for (const c of contacts) {
      const name = c?.notify || c?.name || c?.verifiedName
      if (c?.id) saveName(c.id, name)
      if (c?.lid) saveName(c.lid, name)
    }
  })
  
  sock.ev.on('contacts.update', (updates = []) => {
    for (const c of updates) {
      const name = c?.notify || c?.name || c?.verifiedName
      if (c?.id) saveName(c.id, name)
      if (c?.lid) saveName(c.lid, name)
    }
  })
  
  sock.ev.on('messaging-history.set', ({ contacts = [] }) => {
    for (const c of contacts) {
      const name = c?.notify || c?.name || c?.verifiedName
      if (c?.id) saveName(c.id, name)
      if (c?.lid) saveName(c.lid, name)
    }
  })
}

async function resolveWhatsappName(p, jid, metadata, sock) {
  const baseId = String(jid || '').split('@')[0].split(':')[0]
  
  // 1. Nombre directo en el objeto del evento
  if (p && typeof p === 'object') {
    const direct = p.notify || p.name || p.verifiedName
    if (direct && String(direct).trim()) {
      saveName(jid, direct)
      return String(direct).trim()
    }
  }
  
  // 2. Buscar en nuestra caché de mensajes/contactos
  if (whatsappNameCache.has(jid)) return whatsappNameCache.get(jid)
  if (baseId && whatsappNameCache.has(baseId)) return whatsappNameCache.get(baseId)
  
  // 3. Buscar en los participantes de la metadata del grupo
  const metaList = Array.isArray(metadata?.participants) ? metadata.participants : []
  const foundMeta = metaList.find((m) => {
    if (!m) return false
    const mid = typeof m === 'string' ? m : (m.id || m.jid || m.lid || '')
    return mid === jid || jidFromEvent(m) === jid
  })
  
  if (foundMeta && typeof foundMeta === 'object') {
    const metaName = foundMeta.notify || foundMeta.name || foundMeta.verifiedName
    if (metaName && String(metaName).trim()) {
      saveName(jid, metaName)
      return String(metaName).trim()
    }
  }
  
  // 4. Consultar store o helper getName del bot si existe
  const storeContact = sock?.store?.contacts?.[jid]
  if (storeContact) {
    const storeName = storeContact.notify || storeContact.name || storeContact.verifiedName
    if (storeName && String(storeName).trim()) {
      saveName(jid, storeName)
      return String(storeName).trim()
    }
  }
  
  if (typeof sock?.getName === 'function') {
    try {
      const name = await sock.getName(jid)
      const trimmed = String(name || '').trim()
      if (trimmed && trimmed !== baseId && !trimmed.endsWith('@lid') && !/^\+?\d{7,16}$/.test(trimmed)) {
        saveName(jid, trimmed)
        return trimmed
      }
    } catch {}
  }
  
  return 'Nuevo miembro'
}

function toImageBuffer(data) {
  if (!data) throw new Error('Respuesta vacía de la API')
  if (Buffer.isBuffer(data)) return data
  if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) return Buffer.from(data)
  if (typeof data === 'string') return Buffer.from(data, 'binary')
  if (typeof data === 'object' && Array.isArray(data.data)) {
    return Buffer.from(data.data)
  }
  throw new Error(`Tipo de dato no soportado para Buffer: ${typeof data}`)
}

async function fetchWelcomeCardBuffer({ groupName, userName, memberCount, avatarUrl, mode }) {
  const params = new URLSearchParams({
    apiKey: API_KEY,
    groupName: String(groupName || 'el grupo'),
    mode: mode === 'farewell' ? 'farewell' : 'welcome',
    number: String(userName || 'Nuevo miembro'),
  })
  
  if (Number(memberCount) > 0) params.set('memberCount', String(memberCount))
  if (avatarUrl) params.set('avatarUrl', String(avatarUrl))
  
  const url = `${API_BASE}/api/maker/welcome?${params.toString()}`
  
  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 20000,
    validateStatus: () => true,
  })
  
  const contentType = String(response.headers?.['content-type'] || '')
  if (response.status >= 400 || contentType.includes('application/json')) {
    const rawMsg = Buffer.isBuffer(response.data) ?
      response.data.toString('utf8') :
      String(response.data ?? '')
    throw new Error(`API ${response.status}: ${rawMsg.slice(0, 200)}`)
  }
  
  return toImageBuffer(response.data)
}

export default async function welcomeEvent(sock, update) {
  try {
    bindNameListeners(sock)
    
    const { id, participants, action } = update
    if (!id || !participants?.length) return
    if (action !== 'add' && action !== 'remove') return
    
    const chat = initChat(id)
    if (!chat.welcome || botCallado(sock, id)) return
    
    const metadata = await getGroupMetadata(sock, id)
    const groupName = metadata?.subject || 'el grupo'
    const groupSize = metadata?.participants?.length ?? 0
    const author = jidFromEvent(update.authorPn || update.author)
    const mode = action === 'remove' ? 'farewell' : 'welcome'
    
    for (const p of participants) {
      const jid = jidFromEvent(p)
      if (!jid) continue
      
      const kicked = action === 'remove' && author && author !== jid
      if (kicked && chat.detect) continue
      
      const whatsappName = await resolveWhatsappName(p, jid, metadata, sock)
      const userMention = `@${jidNumber(jid)}`
      const fill = txt => txt.replaceAll('@user', userMention).replaceAll('@group', groupName)
      
      const text = action === 'add' ?
        (chat.welcomeMessage ?
          fill(chat.welcomeMessage) :
          `¡Bienvenido(a) ${userMention} a *${groupName}*!`) :
        (chat.byeMessage ?
          fill(chat.byeMessage) :
          `Sayonara ${userMention}, ¡hasta pronto en *${groupName}*!`)
      
      let avatarUrl = ''
      try {
        avatarUrl = (await sock.profilePictureUrl(jid, 'image')) || ''
      } catch {
        avatarUrl = ''
      }
      
      let image
      try {
        image = await fetchWelcomeCardBuffer({
          groupName,
          userName: whatsappName,
          memberCount: groupSize,
          avatarUrl,
          mode,
        })
      } catch (apiErr) {
        console.warn('⚠️ Falló la API de welcome:', apiErr?.message || apiErr)
        image = avatarUrl ? { url: avatarUrl } : defaultProfilePic()
      }
      
      await sock.sendMessage(
        id,
        image ?
        { image, caption: text, mentions: [jid] } :
        { text, mentions: [jid] }
      )
    }
  } catch (err) {
    console.error('❌ Error en welcome:', err)
  }
}