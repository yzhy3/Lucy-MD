import { initChat } from '../database.js'
import { jidFromEvent, jidNumber } from '../helpers/jid.js'
import { defaultProfilePic } from '../helpers/caja.js'
import { getGroupMetadata } from '../permissions.js'
import { botCallado } from '../features.js'
import { renderWelcomeCard } from '../events/welcomeCard.js'

// Convierte una URL de foto de perfil de WhatsApp a Base64 para incrustarla en el SVG
async function getProfilePicBase64(sock, jid) {
  try {
    const url = await sock.profilePictureUrl(jid, 'image')
    const res = await fetch(url)
    if (!res.ok) return undefined
    const buffer = Buffer.from(await res.arrayBuffer())
    const mime = res.headers.get('content-type') || 'image/jpeg'
    return `data:${mime};base64,${buffer.toString('base64')}`
  } catch {
    return undefined // Si no tiene foto o es privada, welcomeCard usará avatar_contact.png
  }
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

    for (const p of participants) {
      const jid = jidFromEvent(p)
      if (!jid) continue

      const kicked = action === 'remove' && author && author !== jid
      if (kicked && chat.detect) continue

      const number = jidNumber(jid)
      const userMention = `@${number}`
      const fill = txt => txt.replaceAll('@user', userMention).replaceAll('@group', groupName)

      const caption = action === 'add'
        ? (chat.welcomeMessage
            ? fill(chat.welcomeMessage)
            : `- _¡Bienvenido a *${groupName}* *${userMention}*!_\n- _Ahora somos *${groupSize}*_.`)
        : (chat.byeMessage
            ? fill(chat.byeMessage)
            : `- _Se fue el perdedor de *${userMention}*, ojalá no vuelva nunca_.\n- _Aún quedamos *${groupSize}* ganadores._`)

      let image
      try {
        const ppBase64 = await getProfilePicBase64(sock, jid)
        const cardBuffer = await renderWelcomeCard({
          wid: number,
          pp: ppBase64,
          name: userMention,
          title: groupName,
          text: action === 'add'
            ? `Bienvenido al grupo\nMiembros: ${groupSize}`
            : `Abandonó el grupo\nMiembros: ${groupSize}`,
        }, 'png')

        image = cardBuffer
      } catch (err) {
        console.error('⚠️ Error generando tarjeta SVG, usando imagen por defecto:', err)
        try {
          image = { url: await sock.profilePictureUrl(jid, 'image') }
        } catch {
          image = defaultProfilePic()
        }
      }

      await sock.sendMessage(id, image
        ? { image, caption, mentions: [jid] }
        : { text: caption, mentions: [jid] })
    }
  } catch (err) {
    console.error('❌ Error en welcome:', err)
  }
}