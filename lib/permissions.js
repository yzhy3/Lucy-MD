import { areJidsSameUser } from '@whiskeysockets/baileys'
import { jidNumber } from './helpers/jid.js'

const idsOf = p => [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)

const cacheTtl = 30 * 60_000
const esperaError = 60_000
const cache = new Map()
const pendientes = new Map()
const fallos = new Map()

export async function getGroupMetadata(sock, jid) {
  const hit = cache.get(jid)
  if (hit && Date.now() - hit.t < cacheTtl) return hit.metadata

  if (Date.now() - (fallos.get(jid) ?? 0) < esperaError) return hit?.metadata ?? null

  if (!pendientes.has(jid)) {
    pendientes.set(jid, (async () => {
      try {
        const metadata = await sock.groupMetadata(jid)
        cache.set(jid, { metadata, t: Date.now() })
        fallos.delete(jid)
        return metadata
      } catch {
        fallos.set(jid, Date.now())
        return hit?.metadata ?? null
      } finally {
        pendientes.delete(jid)
      }
    })())
  }
  return pendientes.get(jid)
}

export const cachedGroupMetadata = getSock => jid => getGroupMetadata(getSock(), jid).then(m => m ?? undefined)

export const clearGroupCache = jid => (jid ? cache.delete(jid) : cache.clear())

export function updateGroupParticipants({ id, participants = [], action }) {
  const metadata = cache.get(id)?.metadata
  if (!metadata) return

  const lista = metadata.participants ||= []
  for (const p of participants) {
    const nuevo = typeof p === 'string' ? { id: p } : p
    const i = lista.findIndex(x => idsOf(x).some(a => idsOf(nuevo).some(b => areJidsSameUser(a, b))))

    if (action === 'add' && i === -1) lista.push({ admin: null, ...nuevo })
    if (action === 'remove' && i !== -1) lista.splice(i, 1)
    if (action === 'promote' && i !== -1) lista[i].admin = 'admin'
    if (action === 'demote' && i !== -1) lista[i].admin = null
  }
  metadata.size = lista.length
}

export function updateGroupInfo(update) {
  const metadata = cache.get(update.id)?.metadata
  if (!metadata) return
  for (const k of ['subject', 'desc', 'announce', 'restrict', 'memberAddMode', 'joinApprovalMode']) {
    if (k in update) metadata[k] = update[k]
  }
}

export const getOwnerNumbers = () =>
  [].concat(global.config?.owner ?? [])
    .map(o => String(o?.number ?? o).replace(/\D/g, ''))
    .filter(Boolean)

const ownerLids = new Set()

const lidsDeConfig = () =>
  [].concat(global.config?.owner ?? []).map(o => String(o?.lid ?? '').replace(/\D/g, '')).filter(Boolean)

export async function cargarLidsOwner(sock) {
  for (const numero of getOwnerNumbers()) {
    try {
      const lid = await sock.signalRepository?.lidMapping?.getLIDForPN(`${numero}@s.whatsapp.net`)
      if (lid) ownerLids.add(jidNumber(lid))
    } catch (e) {
      console.error(`❌ No se pudo averiguar el LID del owner ${numero}:`, e.message)
    }
  }
  return [...ownerLids]
}

export const isOwnerJid = jid => {
  if (!jid) return false
  const n = jidNumber(jid)
  return getOwnerNumbers().includes(n) || ownerLids.has(n) || lidsDeConfig().includes(n)
}

const findParticipant = (participants, jids) =>
  participants.find(p =>
    idsOf(p).some(a => jids.some(b => b && areJidsSameUser(a, b)))
  )

export const isParticipantAdmin = (participants, jid) =>
  participants.some(p => p.admin && idsOf(p).some(a => areJidsSameUser(a, jid)))

export const isGroupOwnerJid = (metadata, jid) =>
  [metadata?.owner, metadata?.ownerPn].some(o => o && areJidsSameUser(o, jid))

export async function getAdmins(sock, from, senderJids = []) {
  const result = {
    isBotAdmin: false,
    isUserAdmin: false,
    metadata: null,
    participants: [],
    senderParticipant: null
  }

  if (!from?.endsWith('@g.us')) return result

  const metadata = await getGroupMetadata(sock, from)
  if (!metadata) return result

  const participants = metadata.participants || []
  const bot = findParticipant(participants, [sock.user?.id, sock.user?.lid])
  const user = findParticipant(participants, senderJids)

  return {
    isBotAdmin: !!bot?.admin,
    isUserAdmin: !!user?.admin,
    metadata,
    participants,
    senderParticipant: user ?? null
  }
}