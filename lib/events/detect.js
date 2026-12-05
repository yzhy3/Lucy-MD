import { proto } from '@whiskeysockets/baileys'
import { initChat } from '../database.js'
import { jidFromEvent, jidNumber, normalizeJid } from '../helpers/jid.js'
import { botCallado } from '../features.js'

const tag = jid => `*@${jidNumber(jid)}*`
const authorOf = update => jidFromEvent(update.authorPn || update.author)

export async function detectParticipants(sock, update) {
  try {
    const jid = normalizeJid(update.id)
    if (!jid) return

    const chat = initChat(jid)
    if (!chat.detect || botCallado(sock, jid)) return

    const { action } = update
    if (!['promote', 'demote', 'remove'].includes(action)) return

    const author = authorOf(update)
    if (!author) return

    for (const p of update.participants || []) {
      const target = jidFromEvent(p)
      if (!target) continue
      if (action === 'remove' && author === target) continue

      const text = {
        promote: `_${tag(author)} le dio admin a ${tag(target)}._ 🛠️`,
        demote: `_${tag(author)} le quitó el admin a ${tag(target)}._ 🛠️`,
        remove: `_${tag(author)} expulsó a ${tag(target)} del grupo._ 🚫`
      }[action]

      await sock.sendMessage(jid, { text, mentions: [target, author] })
    }
  } catch (err) {
    console.error('❌ Error en detectParticipants:', err)
  }
}

export async function detectGroup(sock, update) {
  try {
    const jid = normalizeJid(update.id)
    if (!jid?.endsWith('@g.us')) return

    const chat = initChat(jid)
    if (!chat.detect || botCallado(sock, jid)) return

    const author = authorOf(update)
    const quien = author ? tag(author) : 'Alguien'
    const mentions = author ? [author] : []

    if (update.subject !== undefined) {
      await sock.sendMessage(jid, { text: `_${quien} cambió el nombre del grupo a:_\n*${update.subject}* ✏️`, mentions })
    }

    if ('desc' in update) {
      const desc = (update.desc || '').split('\n').map(l => (l.trim() ? `_${l.trim()}_` : '')).join('\n')
      const text = update.desc
        ? `_${quien} cambió la descripción del grupo a:_\n${desc}`
        : `_${quien} eliminó la descripción del grupo._`
      await sock.sendMessage(jid, { text, mentions })
    }

    if (update.announce !== undefined) {
      const text = update.announce
        ? `_${quien} cerró el grupo, ahora solo los admins pueden escribir._ 🔒`
        : `_${quien} abrió el grupo, ahora todos pueden escribir._ 🔓`
      await sock.sendMessage(jid, { text, mentions })
    }
  } catch (err) {
    console.error('❌ Error en detectGroup:', err)
  }
}

export async function detectStub(sock, raw) {
  try {
    const tiposStub = proto?.WebMessageInfo?.StubType
    if (!tiposStub || raw.messageStubType !== tiposStub.GROUP_CHANGE_ICON) return

    const jid = normalizeJid(raw.key?.remoteJid)
    if (!jid?.endsWith('@g.us')) return

    const chat = initChat(jid)
    if (!chat.detect || botCallado(sock, jid)) return

    const author = jidFromEvent(raw.participant || raw.key?.participant)
    await sock.sendMessage(jid, {
      text: `_${author ? tag(author) : 'Alguien'} cambió la imagen del grupo._ 🖼️`,
      mentions: author ? [author] : []
    })
  } catch (err) {
    console.error('❌ Error en detectStub:', err)
  }
}
