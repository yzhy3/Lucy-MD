import { getJson } from '../../lib/helpers/http.js'

const identidad = { 'User-Agent': 'Lucy/1.0 (bot de WhatsApp)' }
const cortar = (texto, max) => texto.length > max ? texto.slice(0, max).replace(/\s+\S*$/, '') + '...' : texto

let handler = async (m, { text, usedPrefix, command }) => {
  const texto = (text || '').trim()
  if (!texto) {
    await m.reply(`_Escribe *${usedPrefix + command} <canción>* para buscar la letra._ 🎵`)
    return false
  }
  
  await m.espera('🔍')
  try {
    const lista = await getJson(`https://lrclib.net/api/search?q=${encodeURIComponent(texto)}`, { headers: identidad, timeout: 20_000 })
    const conLetra = lista.filter(c => c.plainLyrics?.trim())
    const cancion = conLetra.find(c => c.artistName.trim().toLowerCase() !== c.trackName.trim().toLowerCase()) || conLetra[0]
    if (!cancion) {
      await m.reply('_No encontré resultados para esa canción, inténtalo de nuevo._ 🔄')
      return false
    }
    return m.reply(`- _*${cancion.trackName}* de *${cancion.artistName}*_ 🎵\n\n${cortar(cancion.plainLyrics.trim(), 3500)}`)
  } catch (e) {
    console.error('❌ letra:', e.message)
    await m.reply(global.messages.error)
    return false
  }
}

handler.command = ['letra', 'lyrics']
handler.help = ['letra <cancion>']
handler.tags = ['bs']
handler.registered = true

export default handler