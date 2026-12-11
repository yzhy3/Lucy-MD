import axios from 'axios'
import { initChat } from '../database.js'
import { jidFromEvent, jidNumber } from '../helpers/jid.js'
import { defaultProfilePic } from '../helpers/caja.js'
import { getGroupMetadata } from '../permissions.js'
import { botCallado } from '../features.js'

const API_BASE = 'https://marin-api.cc.cd'
const API_KEY = 'marin-api'

async function resolveWhatsappName(p, jid, metadata, sock) {
  const cleanNum = jidNumber(jid)
  
  if (p && typeof p === 'object') {
    const direct = p.notify || p.name || p.verifiedName
    if (direct && String(direct).trim()) return String(direct).trim()
  }
  
  const metaList = Array.isArray(metadata?.participants) ? metadata.participants : []
  const foundMeta = metaList.find((m) => jidFromEvent(m) === jid)
  if (foundMeta && typeof foundMeta === 'object') {
    const metaName = foundMeta.notify || foundMeta.name || foundMeta.verifiedName
    if (metaName && String(metaName).trim()) return String(metaName).trim()
  }
  
  if (typeof sock?.getName === 'function') {
    try {
      const name = await sock.getName(jid)
      if (name && String(name).trim() && String(name).trim() !== cleanNum) {
        return String(name).trim()
      }
    } catch {}
  }
  
  const storeContact = sock?.store?.contacts?.[jid]
  if (storeContact) {
    const storeName = storeContact.notify || storeContact.name || storeContact.verifiedName
    if (storeName && String(storeName).trim()) return String(storeName).trim()
  }
  
  return cleanNum || 'Usuario'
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

async function fetchWelcomeCardBuffer({ groupName, userLabel, memberCount, avatarUrl, mode }) {
  const params = new URLSearchParams({
    apiKey: API_KEY,
    groupName: String(groupName || 'el grupo'),
    mode: mode === 'farewell' ? 'farewell' : 'welcome',
  })
  
  if (userLabel) params.set('number', String(userLabel))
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
      const mentionTarget = whatsappName && whatsappName !== jidNumber(jid) ?
        whatsappName :
        jidNumber(jid)
      const userMention = `@${mentionTarget}`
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
          userLabel: whatsappName,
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