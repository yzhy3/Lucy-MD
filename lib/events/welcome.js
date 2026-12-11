import { initChat } from '../database.js'
import { jidFromEvent, jidNumber } from '../helpers/jid.js'
import { defaultProfilePic } from '../helpers/caja.js'
import { getGroupMetadata } from '../permissions.js'
import { botCallado } from '../features.js'
import { buildWelcomeCard } from '../events/welcomeCard.js'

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
      const mode = action === 'add' ? 'welcome' : 'farewell'
      
      const customLegend = action === 'add' ?
        (chat.welcomeLegend || chat.welcomeCardText || '') :
        (chat.byeLegend || chat.byeCardText || '')
      
      const caption = action === 'add' ?
        (chat.welcomeMessage ?
          fill(chat.welcomeMessage) :
          `- _¡Bienvenido a *${groupName}* *${userMention}*!_\n- _Ahora somos *${groupSize}*_.`) :
        (chat.byeMessage ?
          fill(chat.byeMessage) :
          `- _Se fue el perdedor de *${userMention}*, ojalá no vuelva nunca_.\n- _Aún quedamos *${groupSize}* ganadores._`)
      
      let image
      try {
        image = await buildWelcomeCard({
          socket: sock,
          participantJid: jid,
          participantJids: [p, update.authorPn, update.author].filter(Boolean),
          number: number ? `+${number}` : '',
          legend: customLegend ? fill(customLegend) : '',
          mode,
          groupName,
          memberCount: groupSize
        })
      } catch (err) {
        console.error('⚠️ Error generando tarjeta liquid glass, usando respaldo:', err)
        try {
          image = { url: await sock.profilePictureUrl(jid, 'image') }
        } catch {
          image = defaultProfilePic()
        }
      }
      
      await sock.sendMessage(id, image ?
        { image, caption, mentions: [jid] } :
        { text: caption, mentions: [jid] })
    }
  } catch (err) {
    console.error('❌ Error en welcome:', err)
  }
}