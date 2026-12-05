import { jidNumber } from '../../lib/helpers/jid.js'
import { nombreDe } from '../../lib/simple.js'
import { createSticker, autorSticker } from '../../lib/sticker.js'

const fotoPorDefecto = 'https://telegra.ph/file/320b066dc81928b782c7b.png'

let handler = async (m, { conn, args, user }) => {
  let texto
  if (args.length >= 1) {
    texto = args.join(' ')
  } else if (m.quoted && m.quoted.text) {
    texto = m.quoted.text
  } else {
    return m.reply('_Responde a un mensaje o escribe un texto para crear una cita._')
  }

  if (texto.length > 100) {
    return m.reply('_El texto no puede superar los 100 carácteres._')
  }

  const quien = m.quoted ? m.pn(m.quoted.sender) : m.sender
  const nombre = nombreDe(conn, m, quien) || jidNumber(quien)
  const fotoPerfil = await conn.profilePictureUrl(quien, 'image').catch(() => fotoPorDefecto)

  await m.espera()

  try {
    const res = await fetch('https://qc.botcahx.eu.org/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'quote',
        format: 'png',
        backgroundColor: '#000000',
        width: 512,
        height: 768,
        scale: 2,
        messages: [{
          entities: [],
          avatar: true,
          from: { id: 1, name: nombre, photo: { url: fotoPerfil } },
          text: texto,
          replyMessage: {}
        }]
      }),
      signal: AbortSignal.timeout(30_000)
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    const json = await res.json()
    const sticker = await createSticker(Buffer.from(json.result.image, 'base64'), { ...autorSticker(m, user) })

    await conn.sendMessage(m.chat, { sticker }, { quoted: m })
  } catch (e) {
    console.error('❌ qc:', e.message)
    await m.reply(global.messages.error)
    return false
  }
}

handler.command = /^(qc|quotely)$/i

export default handler
