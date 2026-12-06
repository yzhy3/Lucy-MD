import { getJson } from '../../lib/helpers/http.js'

const pickRandom = list => list[Math.floor(Math.random() * list.length)]

const jsonBase = 'https://raw.githubusercontent.com/davidprospero123/api-anime/main/BOT-JSON'

let handler = async (m, { conn, command }) => {
  await m.espera()
  try {
    if (['meme', 'momo'].includes(command)) {
      const res = await getJson('https://g-mini-ia.vercel.app/api/meme')
      if (!res.url) {
        await m.reply('_No se pudo obtener el meme._')
        return false
      }
      return conn.sendMessage(m.chat, { image: { url: res.url } }, { quoted: m })
    }

    if (['cristiano', 'ronaldo', 'cr7'].includes(command)) {
      const lista = await getJson(`${jsonBase}/CristianoRonaldo.json`)
      return conn.sendMessage(m.chat, { image: { url: pickRandom(lista) }, caption: '🤡' }, { quoted: m })
    }

    const lista = await getJson(`${jsonBase}/Messi.json`)
    return conn.sendMessage(m.chat, { image: { url: pickRandom(lista) }, caption: '🐐' }, { quoted: m })
  } catch (e) {
    console.error(e)
    await m.reply(global.messages.error)
    return false
  }
}

handler.command = ['meme', 'momo', 'cristiano', 'ronaldo', 'cr7', 'messi']

export default handler
