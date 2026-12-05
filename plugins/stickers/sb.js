import { autorSticker, createSticker } from '../../lib/sticker.js'
import { getBuffer, lolhuman, hayLolhuman } from '../../lib/helpers/http.js'

const maxStickers = 6

let handler = async (m, { conn, text, user }) => {
  const busqueda = (text || '').trim()
  if (!busqueda) {
    await m.reply('_Escribe qué stickers buscar._ 🧩')
    return false
  }
  if (!hayLolhuman()) {
    await m.reply('_Este comando todavía no está configurado._')
    return false
  }

  await m.espera('🧩')
  try {
    const packs = (await lolhuman('stickerwa', { query: busqueda }, { timeout: 30_000 }).catch(() => [])).filter(p => p.stickers?.length)
    if (!packs.length) {
      await m.reply('_No encontré stickers de eso._ 🧩')
      return false
    }
    const pack = packs[Math.floor(Math.random() * Math.min(3, packs.length))]
    const opciones = autorSticker(m, user)
    let enviados = 0
    for (const url of pack.stickers.slice(0, maxStickers + 4)) {
      if (enviados >= maxStickers) break
      try {
        const sticker = await createSticker(await getBuffer(url, { timeout: 20_000 }), opciones)
        await conn.sendMessage(m.chat, { sticker }, { quoted: m })
        enviados++
      } catch {}
    }
    if (!enviados) throw new Error('ningún sticker se pudo convertir')
  } catch (e) {
    console.error('❌ stickers:', e.message)
    await m.reply(global.messages.error)
    return false
  }
}

handler.command = ['stickers', 'stickerpack', 'buscarsticker', 'buscarstickers']

export default handler