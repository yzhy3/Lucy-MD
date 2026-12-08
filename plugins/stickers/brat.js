import axios from 'axios'
import { createSticker, autorSticker } from '../../lib/sticker.js'

const fetchSticker = async (text, attempt = 1) => {
  try {
    const response = await axios.get(`https://skyzxu-brat.hf.space/brat`, {
      params: { text },
      responseType: 'arraybuffer'
    })
    return response.data
  } catch (error) {
    if (error.response?.status === 429 && attempt <= 3) {
      const retryAfter = error.response.headers['retry-after'] || 5
      await new Promise(resolve => setTimeout(resolve, retryAfter * 1000))
      return fetchSticker(text, attempt + 1)
    }
    throw error
  }
}

let handler = async (m, { conn, text, user }) => {
  if (!text) {
    await m.reply('_Por favor, escribe un texto para generar el sticker brat. Ejemplo: .brat Hola Luis Papi_')
    return false
  }
  
  try {
    await m.reply('_Creando tu sticker brat, por favor espera..._')
    
    const buffer = await fetchSticker(text)
    
    const sticker = await createSticker(buffer, {
      isVideo: false,
      ...autorSticker(m, user)
    })
    
    await conn.sendMessage(m.chat, { sticker }, { quoted: m })
  } catch (e) {
    console.error('❌ Error creando sticker brat:', e)
    await m.reply('_Ocurrió un error al generar el sticker brat._')
    return false
  }
}

handler.command = /^(brat)$/i
handler.help = ['brat <texto>']
handler.tags = ['sticker']
handler.registered = true

export default handler