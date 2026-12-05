let handler = async (m, { conn, text, command, participants }) => {
  switch (command) {
    case 'del':
    case 'delete':
    case 'borrar':
      if (!m.quoted) return m.reply('_Responde a un mensaje para borrarlo._')
      return conn.sendMessage(m.chat, { delete: m.quoted.key })

    case 'hidetag':
    case 'tag':
    case 'ht':
    case 'tagall':
    case 'all': {
      if (!text) return m.reply('_Escribe un mensaje para etiquetar a todos._')
      try {
        return await conn.sendMessage(
          m.chat,
          { text, mentions: participants.map(p => p.id) },
          { quoted: m }
        )
      } catch (e) {
        console.error(e)
        return m.reply('_Ocurrió un error al intentar etiquetar a todos los miembros._')
      }
    }

    case 'resetlink':
    case 'revoke':
      try {
        await conn.groupRevokeInvite(m.chat)
        return m.reply('_¡El enlace de invitación del grupo ha sido reestablecido exitosamente!_')
      } catch (e) {
        console.error(e)
        return m.reply('_Ocurrió un error al intentar reestablecer el enlace._')
      }
  }
}

handler.command = ['del', 'delete', 'borrar', 'hidetag', 'tag', 'ht', 'tagall', 'all', 'resetlink', 'revoke']
handler.group = true
handler.admin = true
handler.botAdmin = true

export default handler
