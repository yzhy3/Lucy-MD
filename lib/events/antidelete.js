import { normalizeMessageContent } from '@whiskeysockets/baileys'
import { jidFromMessage, jidNumber } from '../helpers/jid.js'
import { botCallado } from '../features.js'

const messageStore = new Map()

export function storeMessage(msg) {
  try {
    if (!msg?.key?.id) return
    if (!msg.message) return

    messageStore.set(msg.key.id, msg)

    if (messageStore.size > 1000) {
      const firstKey = messageStore.keys().next().value
      messageStore.delete(firstKey)
    }
  } catch (e) {
    console.error('❌ Error guardando mensaje:', e)
  }
}

export const mensajesDe = (chat, max = 150) =>
  [...messageStore.values()].filter(msg => msg.key?.remoteJid === chat).slice(-max)

export async function antideleteEvent(sock, updates) {
  try {
    for (const update of updates) {
      if (!update?.key) continue
      if (!update.key.remoteJid?.endsWith('@g.us')) continue

      if (update.update?.message !== null) continue

      const chatId = update.key.remoteJid
      const chat = global.db?.data?.chats?.[chatId]
      if (!chat || !chat.antidelete || botCallado(sock, chatId)) continue

      const original = messageStore.get(update.key.id)
      if (!original || original.key.fromMe) continue

      const sender = jidFromMessage(original, sock.user?.id)
      if (!sender) continue

      let text = '[Mensaje]'
      const m = normalizeMessageContent(original.message) || {}

      if (m.conversation) text = m.conversation
      else if (m.extendedTextMessage?.text) text = m.extendedTextMessage.text
      else if (m.imageMessage) text = m.imageMessage.caption || '[Imagen]'
      else if (m.videoMessage) text = m.videoMessage.caption || '[Video]'
      else if (m.stickerMessage) text = '[Sticker]'
      else if (m.audioMessage) text = '[Audio]'

      await sock.sendMessage(chatId, {
        text:
          `_*@${jidNumber(sender)}* eliminó este mensaje:_\n_*${text}*_`,
        mentions: [sender]
      })

      messageStore.delete(update.key.id)
    }
  } catch (e) {
    console.error('❌ Error en antidelete:', e)
  }
}
