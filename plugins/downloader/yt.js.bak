import yts from 'yt-search'
import { enviarYoutube, confirmarReaccion } from '../../lib/helpers/ytdlp.js'
import { precios, mensajeSinDiamantes } from '../../lib/economia.js'

const comandosAudio = ['play', 'ytmp3', 'yt']
const comandosVideo = ['play2', 'ytmp4', 'yt2']

const esLink = texto => /youtube\.com|youtu\.be/.test(texto || '')
const precio = command => comandosVideo.includes(command) ? precios.videoYoutube : precios.descarga

let handler = async (m, { conn, args, text, command, user, usedPrefix }) => {
  if (!text) return m.reply('_Escribe lo que quieres buscar._')

  const isAudio = comandosAudio.includes(command)
  const conLink = esLink(args[0])

  if (!conLink && user.diamonds < precio(command)) return m.reply(mensajeSinDiamantes(precio(command), user, usedPrefix))

  await m.espera()
  try {
    let video

    if (!conLink) {
      const search = await yts(text)
      video = search.videos?.[0]
      if (!video) {
        await m.reply('_No se encontraron resultados._')
        return false
      }
    } else {
      const url = args[0]
      const id = url.split('v=')[1]?.split('&')[0] || url.split('/').pop().split('?')[0]
      video = { ...(await yts({ videoId: id }).catch(() => null)), url }
    }

    return await enviarYoutube(conn, m, video, isAudio, {
      confirmar: !conLink,
      cobro: conLink ? null : { user, precio: precio(command), usedPrefix }
    })
  } catch (e) {
    console.error('❌ youtube:', e.message)
    await m.reply(global.messages.error)
    return false
  }
}

handler.command = [...comandosAudio, ...comandosVideo]
handler.descarga = true
handler.registered = true
handler.help = ['play', 'play2']
handler.tags = ['dl']

handler.diamonds = (m, { args, command }) => esLink(args[0]) ? precio(command) : 0

handler.before = (m, { conn }) => confirmarReaccion(conn, m)

export default handler