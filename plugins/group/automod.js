let handler = async (m, { conn, args, usedPrefix, command }) => {
  if (!m.isGroup) return m.reply(global.msg.group)

  const chat = global.db.data.chats[m.chat]
  const option = (args[0] || '').toLowerCase()

  if (option === 'on' || option === 'activar' || option === 'enable') {
    chat.automod18 = true
    return m.reply('🛡️ *AutoMod +18 activado* en este grupo.\n_Detecta y actúa sobre contenido NSFW (fotos, stickers, videos)._')
  }

  if (option === 'off' || option === 'desactivar' || option === 'disable') {
    chat.automod18 = false
    return m.reply('🔓 *AutoMod +18 desactivado* en este grupo.')
  }

  const estado = chat.automod18 ? 'Activado ✅' : 'Desactivado ❌'
  return m.reply(
    `*Estado AutoMod +18:* ${estado}\n\nUsa *${usedPrefix + command} on* o *${usedPrefix + command} off*`
  )
}

handler.command = ['automod', 'antinsfw', 'anti18']
handler.help = ['automod on/off']
handler.tags = ['group']
handler.admin = true
handler.botAdmin = true
handler.group = true

export default handler
