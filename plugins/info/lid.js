let handler = async (m, { conn }) => {
  await m.react('🛰️')

  const objetivo = m.quoted?.key.participant || m.key.participant || m.key.remoteJid

  const esLID = objetivo.endsWith('@lid')
  const tipo = esLID ? 'LID oculto (@lid)' : 'Número visible (@s.whatsapp.net)'
  const numero = objetivo.replace(/[^0-9]/g, '')

  const mensaje = `
- _*Información del usuario:*_ 

- _*Número:* +${numero}_
- _*Tipo de cuenta:* ${tipo}_
- _*Identificador:* ${objetivo}_
`.trim()

  await conn.sendMessage(m.chat, { text: mensaje }, { quoted: m })
}

handler.command = ['lid']

export default handler
