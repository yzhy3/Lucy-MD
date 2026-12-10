import { getJson } from '../../lib/helpers/http.js'

let handler = async (m, { text, usedPrefix, command }) => {
  const texto = (text || '').trim()
  if (!texto) {
    await m.reply(`✎ Escribe *${usedPrefix + command} <petición>* para que *Gemini* te responda.`)
    return false
  }
  
  const botname = 'test'
  const prompt = `Tu nombre es ${botname} y parece haber sido creada por 7Noonly. Tu versión actual es 1.0, Tú usas el idioma Español. Llamarás a las personas por su nombre, te gusta ser divertida, y te encanta aprender. Lo más importante es que debes ser amigable con la persona con la que estás hablando.`
  
  const lucyUrl = global?.api?.lucy?.url
  const lucyKey = global?.api?.lucy?.key
  
  if (!lucyUrl || !lucyKey) {
    await m.reply('✎ Falta configurar *global.api.lucy.url* o *global.api.lucy.key*.')
    return false
  }
  
  const apiUrl = `${global.api.lucy.url}/api/ai/gemini?apiKey=${encodeURIComponent(global.api.lucy.key)}&text=${encodeURIComponent(texto)}&promptSystem=${encodeURIComponent(prompt)}`
  
  await m.espera('⏳')
  try {
    const json = await getJson(apiUrl, { timeout: 25_000 })
    const replyText = json?.data?.response || json?.result
    
    if (!json?.status || !replyText) {
      await m.reply('✎ No se pudo obtener una *respuesta* válida.')
      return false
    }
    
    return m.reply(replyText)
  } catch (e) {
    console.error('❌ gemini:', e.message)
    await m.reply(global.messages.error)
    return false
  }
}

handler.command = ['ia', 'ai', 'gemini', 'chatgpt', 'gpt', 'test']
handler.help = ['ia <petición>']
handler.tags = ['ai']
handler.registered = true

export default handler