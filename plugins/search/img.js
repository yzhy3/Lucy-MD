import { getText } from '../../lib/helpers/http.js'

const prohibited = ['caca', 'polla', 'porno', 'porn', 'gore', 'cum', 'semen', 'puta', 'puto', 'culo', 'putita', 'putito', 'pussy', 'hentai', 'pene', 'coño', 'asesinato', 'zoofilia', 'mia khalifa', 'desnudo', 'desnuda', 'cuca', 'chocha', 'muertos', 'pornhub', 'xnxx', 'xvideos', 'teta', 'vagina', 'marsha may', 'misha cross', 'sexmex', 'furry', 'furro', 'furra', 'xxx', 'rule34', 'panocha', 'pedofilia', 'necrofilia', 'pinga', 'horny', 'ass', 'nude', 'popo', 'nsfw', 'femdom', 'futanari', 'erofeet', 'sexo', 'sex', 'yuri', 'ero', 'ecchi', 'blowjob', 'anal', 'ahegao', 'pija', 'verga', 'trasero', 'violation', 'violacion', 'bdsm', 'cachonda', '+18', 'cp', 'mia marin', 'lana rhoades', 'cogiendo', 'cepesito', 'hot', 'buceta', 'rule', 'r u l e']

function isProhibited(text) {
  const t = text.toLowerCase()
  const words = t.split(/[^a-záéíóúñ0-9+]+/)
  return prohibited.some(w => (w.length <= 4 ? words.includes(w) : t.includes(w)))
}

async function searchImages(query) {
  const html = await getText(
    `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&form=HDRSC3&adlt=strict`
  )
  const urls = [...html.matchAll(/murl&quot;:&quot;(.*?)&quot;/g)].map(v => v[1])
  return [...new Set(urls)].filter(u => /^https?:\/\//.test(u))
}

let handler = async (m, { conn, text }) => {
  if (!text) return m.reply('_Escribe lo que quieres buscar._')

  if (isProhibited(text)) {
    await m.reply('_No busques esas cosas, imbécil._')
    return m.react('🧐')
  }

  await m.espera('🔍')
  try {
    const results = (await searchImages(text)).slice(0, 15).sort(() => Math.random() - 0.5)
    if (!results.length) {
      await m.reply(`_No encontré imágenes de *${text}*._`)
      return false
    }

    for (const url of results.slice(0, 4)) {
      try {
        await conn.sendMessage(m.chat, { image: { url } }, { quoted: m })
        return
      } catch {}
    }
    throw new Error('no se pudo descargar ninguna imagen')
  } catch (e) {
    console.error('❌ imagen:', e.message)
    await m.reply(global.messages.error)
    return false
  }
}

handler.command = ['image', 'gimage', 'imagen', 'img', 'foto', 'picture', 'pic']
handler.help = ['imagen']
handler.tags = ['bs']
handler.registered = true

export default handler
