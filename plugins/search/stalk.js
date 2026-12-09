import { getJson, lolhuman } from '../../lib/helpers/http.js'

const identidad = { 'User-Agent': 'ChimBot/1.0 (bot de WhatsApp)' }
const cortar = (texto, max) => texto.length > max ? texto.slice(0, max).replace(/\s+\S*$/, '') + '...' : texto
const cifra = n => Number.isFinite(Number(n)) ? new Intl.NumberFormat('es', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(n)) : '?'
const lineas = filas => filas.filter(Boolean).join('\n')

const redesStalk = { ig: 'ig', instagram: 'ig', tt: 'tt', tiktok: 'tt', gh: 'gh', github: 'gh', yt: 'yt', youtube: 'yt' }
const directos = { igstalk: 'ig', ttstalk: 'tt', tiktokstalk: 'tt', ghstalk: 'gh', ytstalk: 'yt' }

async function conFoto(conn, m, foto, texto) {
  if (foto) {
    try {
      return await conn.sendMessage(m.chat, { image: { url: foto }, caption: texto }, { quoted: m })
    } catch {}
  }
  return m.reply(texto)
}

async function stalk(m, conn, red, usuario, usedPrefix) {
  usuario = (usuario || '').replace(/^@/, '').trim()
  if (!red || !usuario) {
    await m.reply(`- _Escribe *${usedPrefix}stalk <red> <usuario>*_ 🕵️\n- _Redes: *ig*, *tt*, *gh* (GitHub) y *yt* (YouTube)._`)
    return false
  }
  
  if (red === 'gh') {
    let u
    try {
      u = await getJson(`https://api.github.com/users/${encodeURIComponent(usuario)}`, { headers: { ...identidad, Accept: 'application/vnd.github+json' }, timeout: 20_000 })
    } catch {
      await m.reply('_Ese usuario de GitHub no existe._ 🕵️')
      return false
    }
    return conFoto(conn, m, u.avatar_url, lineas([
      `- _*${u.name || u.login}* (@${u.login})_ 🐙`,
      u.bio && `- _${cortar(u.bio, 200)}_`,
      `- _Repositorios: *${u.public_repos}*_`,
      `- _Seguidores: *${cifra(u.followers)}* · Siguiendo: *${cifra(u.following)}*_`,
      `- _Creado: *${new Date(u.created_at).toLocaleDateString('es')}*_`,
      u.html_url
    ]))
  }
  
  try {
    if (red === 'ig') {
      const u = await lolhuman(`stalkig/${encodeURIComponent(usuario)}`)
      return conFoto(conn, m, u.photo_profile, lineas([
        `- _*${u.fullname || u.username}*${u.fullname ? ` (${u.username})` : ''}_ 📸`,
        u.bio && `- _${cortar(u.bio, 300)}_`,
        `- _Publicaciones: *${cifra(u.posts)}*_`,
        `- _Seguidores: *${cifra(u.followers)}* · Siguiendo: *${cifra(u.following)}*_`,
        `https://instagram.com/${usuario}`
      ]))
    }
    if (red === 'tt') {
      const u = await lolhuman(`stalktiktok/${encodeURIComponent(usuario)}`)
      return conFoto(conn, m, u.user_picture, lineas([
        `- _*${u.nickname || u.username}* (@${u.username})${u.verified ? ' ✔️' : ''}_ 🎵`,
        u.bio && `- _${cortar(u.bio, 300)}_`,
        `- _Seguidores: *${cifra(u.followers)}* · Siguiendo: *${cifra(u.followings)}*_`,
        `- _Me gusta: *${cifra(u.likes)}* · Videos: *${cifra(u.video)}*_`,
        `https://tiktok.com/@${u.username}`
      ]))
    }
    const canal = (await lolhuman('ytchannel', { query: usuario }))?.[0]
    if (!canal) throw new Error('sin canal')
    return conFoto(conn, m, canal.channel_picture?.high?.url, lineas([
      `- _*${canal.channel_name}*_ ▶️`,
      canal.channel_about && `- _${cortar(canal.channel_about, 300)}_`,
      canal.channel_created && `- _Creado: *${new Date(canal.channel_created).toLocaleDateString('es')}*_`,
      `https://youtube.com/channel/${canal.channel_id}`
    ]))
  } catch (e) {
    console.error(`❌ stalk ${red}:`, e.message)
    await m.reply('_No encontré ese usuario o su cuenta es privada._ 🕵️')
    return false
  }
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const directo = directos[command]
  const red = directo || redesStalk[(args[0] || '').toLowerCase()]
  const usuario = directo ? (text || '').trim() : args.slice(1).join(' ')
  if (red && usuario) await m.espera('🕵️')
  return stalk(m, conn, red, usuario, usedPrefix)
}

handler.command = ['stalk', 'igstalk', 'ttstalk', 'tiktokstalk', 'ghstalk', 'ytstalk']

export default handler