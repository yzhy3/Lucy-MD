import { precios, siHayTexto } from '../../lib/economia.js'
import { createRequire } from 'module'
import { getBuffer, getJson } from '../../lib/helpers/http.js'

const sharp = createRequire(import.meta.url)('sharp')
const api = 'https://www.tikwm.com/api'
const maxHistorias = 10

const link = u => (u?.startsWith('/') ? `https://www.tikwm.com${u}` : u)

async function tikwm(ruta) {
  const res = await getJson(`${api}${ruta}`, { timeout: 30_000 })
  if (res.code !== 0) throw new Error(`tikwm: ${res.msg || 'sin respuesta'}`)
  return res.data
}

async function mandarHistoria(conn, m, h) {
  if (h.images?.length) {
    for (const foto of h.images) {
      const imagen = await sharp(await getBuffer(link(foto))).jpeg({ quality: 92 }).toBuffer()
      await conn.sendMessage(m.chat, { image: imagen }, { quoted: m })
    }
  } else if (h.play) {
    await conn.sendMessage(m.chat, { video: await getBuffer(link(h.play), { timeout: 60_000 }), mimetype: 'video/mp4' }, { quoted: m })
  }
}

let handler = async (m, { conn, args, usedPrefix, command }) => {
  const entrada = (args[0] || '').trim()
  if (!entrada) {
    await m.reply('_Escribe el usuario de TikTok o el link de una historia._')
    return false
  }

  await m.espera()
  try {
    if (/^https?:\/\/\S*tiktok\.com\//i.test(entrada)) {
      await mandarHistoria(conn, m, await tikwm(`/?url=${encodeURIComponent(entrada)}`))
      return
    }

    const usuario = entrada.replace(/^@/, '')
    if (!/^[\w.]{2,24}$/.test(usuario)) {
      await m.reply('_Ese usuario no es válido._')
      return false
    }
    const historias = (await tikwm(`/user/story?unique_id=${encodeURIComponent(usuario)}`))?.videos || []
    if (!historias.length) {
      await m.reply(`_*@${usuario}* no tiene historias activas ahora, o la cuenta es privada._`)
      return false
    }
    for (const h of historias.slice(0, maxHistorias)) await mandarHistoria(conn, m, h)
  } catch (e) {
    console.error('❌ ttstory:', e.message)
    await m.reply(global.messages.error)
    return false
  }
}

handler.command = ['ttstory', 'tiktokstory', 'ttstories', 'tthistoria']
handler.help = ['tiktokstory']
handler.tags = ['dl']
handler.registered = true
handler.diamonds = siHayTexto(precios.descarga)

export default handler
