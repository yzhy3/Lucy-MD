import { precios, siHayTexto } from '../../lib/economia.js'
import path from 'path'
import { getText, http } from '../../lib/helpers/http.js'

const maxMb = 100

const tipos = {
  zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed', apk: 'application/vnd.android.package-archive',
  pdf: 'application/pdf', mp3: 'audio/mpeg', mp4: 'video/mp4', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
  txt: 'text/plain', exe: 'application/x-msdownload', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
}

async function linkDirecto(url) {
  const html = await getText(url)
  const directo = html.match(/href="(https?:\/\/download[^"]+)"/)?.[1]
  const escondido = html.match(/data-scrambled-url="([^"]+)"/)?.[1]
  const link = directo || (escondido && Buffer.from(escondido, 'base64').toString())
  if (!link || !/^https?:\/\/download/.test(link)) throw new Error('no encontré el link directo (¿el archivo existe?)')
  const nombre = decodeURIComponent(html.match(/<div class="filename">([^<]+)</)?.[1] || link.split('/').pop().split('?')[0]).trim()
  return { link, nombre }
}

let handler = async (m, { conn, args }) => {
  if (!/^https?:\/\/(www\.)?mediafire\.com\/(file|view|download)\//i.test(args[0] || '')) {
    await m.reply('_Ingresa el link del archivo de Mediafire que quieres descargar._')
    return false
  }

  await m.espera()
  try {
    const { link, nombre } = await linkDirecto(args[0])
    const res = await http(link, { timeout: 5 * 60_000 })
    const tamaño = Number(res.headers.get('content-length') || 0)
    if (tamaño > maxMb * 1024 * 1024) {
      await m.reply(`_El archivo pesa más de *${maxMb} MB*, no lo puedo mandar._`)
      return false
    }
    const extension = path.extname(nombre).slice(1).toLowerCase()
    await conn.sendMessage(m.chat, {
      document: Buffer.from(await res.arrayBuffer()),
      fileName: nombre,
      mimetype: tipos[extension] || 'application/octet-stream'
    }, { quoted: m })
  } catch (e) {
    console.error('❌ mediafire:', e.message)
    await m.reply(/link directo|HTTP 404|HTTP 410/.test(e.message)
      ? '_No pude bajar ese archivo, puede que lo hayan borrado o sea privado._'
      : global.messages.error)
    return false
  }
}

handler.command = ['mediafire', 'mf']
handler.help = ['mediafire']
handler.tags = ['dl']
handler.registered = true
handler.diamonds = siHayTexto(precios.descarga)

export default handler
