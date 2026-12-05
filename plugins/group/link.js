let handler = async (m, { conn }) => {
  try {
    const code = await conn.groupInviteCode(m.chat)
    return m.reply(`_Enlace de invitación del grupo:_\n\`\`\`https://chat.whatsapp.com/${code}\`\`\``)
  } catch (e) {
    console.error(e)
    return m.reply('_Ocurrió un error al intentar obtener el enlace._')
  }
}

handler.command = ['link', 'enlace']
handler.group = true
handler.botAdmin = true

export default handler
