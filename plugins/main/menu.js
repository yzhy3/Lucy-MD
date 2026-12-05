import fs from 'fs'
import { fileURLToPath } from 'url'
import { getNeedExp } from '../../lib/level.js'
import { caja } from '../../lib/helpers/caja.js'
import { comandosMenu } from '../../lib/helpers/nsfw.js'
import { precios } from '../../lib/economia.js'

const banner = fileURLToPath(new URL('../../storage/img/menu.jpg', import.meta.url))

const seccionesMenu = [
[' 👤 *「 PERFILES 」* 👤', [
'profile | .perfil', 'level | .nivel', 'reg', 'unreg', 'id', 'lid'
]],
[' 👥 *「 GRUPOS 」* 👥', [
'open | .abrir', 'close | .cerrar', 'admin | .promote', 'unadmin | .demote', 'ban | .kick',
'hidetag | .tag', 'delete | .del', 'fijar', 'desfijar', 'mute', 'unmute', 'warn', 'unwarn', 'warnlist',
'setname', 'setdesc', 'setpp', 'setwelcome', 'setbye', 'resetlink', 'link', 'on', 'off'
]],
[' 💰 *「 ECONOMÍA 」* 💰', [
'balance | .bal', 'bank | .banco', 'transfer | .transferir', 'hourly', 'daily | .claim', 'weekly | .semanal', 'mine | .minar',
'mine2 | .minar2', 'mine3 | .minar3', 'rob | .robar', 'work | .trabajar', 'leaderboard | .lb'
]],
[' 🎰 *「 CASINO 」* 🎰', [
'jackpot | .slot', 'raspadita', 'ruleta', 'dados', 'cf', 'ppt',
'cf *@user*', 'dados *@user*', 'ppt *@user*', 'elegir (ppt por privado)'
]],
[' 🎮 *「 JUEGOS 」* 🎮', [
'acertijo', 'cancion | .adivinalacancion', 'ttt (opciones)', 'ttt bot *[nivel]*', 'ttt *@user [apuesta]*', 'chiste', 'poema', 'frase', 'verdad *[@user]*', 'reto *[@user]*', 'vor *[@user]*',
'sorteo *<objeto>*', 'top *<texto>*', 'dox *[@user]*', 'meme', 'cr7', 'messi'
]],
[' 📊 *「 PORCENTAJES 」* 📊', [
'gay', 'lesbiana', 'imbecil', 'gilipollas', 'ship *@user*'
]],
[' 💕 *「 PAREJAS 」* 💕', [
'pareja', 'aceptar', 'rechazar', 'terminar', 'mipareja', 'parejas (lista)'
]],
[' 🫂 *「 ACCIONES 」* 🫂', [
'abrazar *@user*', 'besar *@user*', 'bofetada *@user*', 'golpear *@user*', 'luchar *@user*', 'matar *@user*'
]],
[' 🎨 *「 EFECTOS 」* 🎨', [
'simp *[@user]*', 'horny *[@user]*', 'wasted *[@user]*', 'carcel *[@user]*', 'passed *[@user]*', 'comunista *[@user]*',
'triggered *[@user]*', 'corazon', 'arcoiris', 'vidrio', 'byn', 'invertir', 'sepia', 'pixelar', 'borroso',
'tweet *<texto>*', 'ytcomment *<texto>*', 'oogway *<texto>*', 'estupido *<texto>*', 'mentiroso *[@user]*'
]],
[` 🧩 *「 STICKERS 」* 🧩 (💎${precios.stickers})`, [
'sticker | .s', 'stickeraudio | .sa', 'ttp *<texto>*', 'attp *<texto>*', 'brat *<texto>*', 'qc *<texto>*', 'toimg', 'tovideo', 'wm *<pack> | <autor>*'
]],
[' 🛠️ *「 HERRAMIENTAS 」* 🛠️', [
'ia *<pregunta>*', 'iavoz *<pregunta>*', 'resumen | .quemeperdi', `crear *<descripción>* (💎 ${precios.iaImagen})`, 'tourl (responde a una imagen)', 'tomp3 (responde a un video o audio)', 'tts *[voz] <texto>*', 'tts (lista de voces)'
]],
[` ⬇️ *「 DESCARGAS 」* (💎 ${precios.descarga})`, [
'apk *<nombre>*', 'fb *<link>*', 'ig *<link>*', 'igstory *<usuario>*', 'tiktok *<link>*', 'ttstory *<usuario>*', 'x *<link>*',
'pin *<link>*', 'soundcloud *<texto o link>*', 'mediafire *<link>*', 'play *<texto>*', `play2 *<texto>* (💎 ${precios.videoYoutube})`
]],
[' 🔎 *「 BUSCADORES 」* 🔎', [
'letra *<canción>*', 'wiki *<tema>*', 'clima *<ciudad>*', 'imagen *<texto>*', 'pinterest | .pin *<texto>*', 'yts | .ytsearch *<texto>*', `yts *<número>* (audio, 💎 ${precios.descarga})`, `yts2 *<número>* (video, 💎 ${precios.videoYoutube})`
]]
]

const seccionNsfw = [' 🔞 *「 ACCIONES +18 」* 🔞', [
'fuck *@user*', 'anal *@user*', 'blowjob *@user*', 'sixnine *@user*', 'cum *@user*',
'grabboobs *@user*', 'spank *@user*', 'suckboobs *@user*', 'yuri *@user*'
]]
const seccionesFotos = () => {
const precio = `💎 ${precios.nsfw}`
return [
[` 🔞 *「 HENTAI 」* (${precio})`, comandosMenu('hentai')],
[` 🔞 *「 NSFW 」* (${precio})`, comandosMenu('nsfw')]
].filter(([, cmds]) => cmds.length)
}

const saludo = () => {
const h = new Date().getHours()
if (h < 6) return '_Ten una linda noche_ 🌙'
if (h < 12) return '_Ten una linda mañana_ 🌅'
if (h < 19) return '_Ten una linda tarde_ 🌇'
return '_Ten una linda noche_ 🌃'
}

const uptime = () => {
const s = Math.floor(process.uptime())
return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, '0')).join(':')
}

const ownerName = () => [].concat(global.config.owner)[0]?.name ?? 'Owner'


let handler = async (m, { conn, usedPrefix, user, chat }) => {
const p = usedPrefix

const inicio = caja(null, [
` _¡Hola, @${m.sender.split('@')[0]}! soy *${global.config.bot.name}*._`,
` ${saludo()}`,
` ≡ \`Creator :\` ${ownerName()}_ 👑`,
` 𖦹 𓈒 Version: ${global.config.bot.version}_ ⚙️`,
` 𖦹 𓈒 Prefijo: ${p}_ 📎`,
` 𖦹 𓈒 Uptime: ${uptime()}_ ⏳`
])

const balance = caja('  📊 *「 BALANCE 」* 📊', [
`  _Usuario: *${user.name || m.pushName || 'Sin registrar'}*_ 👤`,
`  _Monedas: *${user.coins}*_ 🪙`,
`  _Diamantes: *${user.diamonds}*_ 💎`,
`  _Exp: *${user.exp}/${getNeedExp(user.level)}*_ ✨`,
`  _Nivel: *${user.level}*_ 📈`,
`  _Rol: *${user.role}*_ 🏷️`
])

const secciones = chat.nsfw ? [...seccionesMenu, seccionNsfw, ...seccionesFotos()] : seccionesMenu
const cajas = secciones.map(([titulo, cmds]) => caja(titulo, cmds.map(c => ` _${p}${c.replaceAll(' | .', ` | ${p}`)}_`)))

const caption = [inicio, balance, ...cajas].join('\n\n')

if (fs.existsSync(banner)) {
return conn.sendMessage(m.chat, { image: fs.readFileSync(banner), caption, mentions: [m.sender] }, { quoted: m })
}
return m.reply(caption, { mentions: [m.sender] })
}

handler.command = /^(menu|help|ayuda|comandos)$/i

export default handler