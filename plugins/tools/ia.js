import { getJson } from '../../lib/helpers/http.js'

let handler = async (m, { text, usedPrefix, command }) => {
  const texto = (text || '').trim()
  if (!texto) {
    await m.reply(`✎ Escribe *${usedPrefix + command} <petición>* para que *Gemini* te responda.`)
    return false
  }
  
  const botName = global.config?.bot?.name || global.wm || 'Marin Kitagawa'
  
  const usuario = global.db.data.users[m.sender].name || 'usuario'
  
  const prompt = `Tu nombre es ${botName}, Tú usas el idioma Español. Llamarás a las personas por su nombre ${usuario}, te gusta ser divertida, y te encanta aprender. Lo más importante es que debes ser amigable con la persona con la que estás. t
   hablando ${usuario}.`
  
  
  const apiUrl = `${global.api.marin.url}/api/ai/gemini?apiKey=${encodeURIComponent(global.api.marin.key)}&text=${encodeURIComponent(texto)}&promptSystem=${encodeURIComponent(prompt)}`
  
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