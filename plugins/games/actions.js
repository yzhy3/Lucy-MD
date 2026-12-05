import path from 'path'
import { fileURLToPath } from 'url'
import { getTarget, tag } from '../../lib/simple.js'

const mediaPath = fileURLToPath(new URL('../../storage/actions/', import.meta.url))

const acciones = [
{
cmds: ['abrazar', 'abrazo', 'abrazos', 'hug'],
file: 'hug-darker-than-black.mp4',
text: (a, b) => `_*${a}* le dió un fuerte abrazo a *${b}*._ 🫂`
},
{
cmds: ['besar', 'besa', 'beso', 'kiss'],
file: 'kiss.mp4',
text: (a, b) => `_*${a}* besó de lengua a *${b}*._👅`
},
{
cmds: ['bofetada', 'bofetear', 'bofetadas'],
file: 'slap-jjk.mp4',
text: (a, b) => `_*${a}* le dió una bofetada a *${b}*._`
},
{
cmds: ['golpear', 'golpe', 'puñetazo', 'puñetazazo', 'puño'],
file: 'some-guy-getting-punch-anime-punching-some-guy-anime.mp4',
text: (a, b) => `_*¡${a}* le partio la cara a *${b}!*_ 👊`
},
{
cmds: ['luchar', 'pelea', 'pelear'],
file: 'sung-jin-woo-jinwoo.mp4',
text: (a, b) => `_*¡${a}* tuvo una pelea a muerte con *${b}!*_ 🤺`
},
{
cmds: ['matar', 'mata', 'kill'],
file: 'yumeko-mirai-nikki.mp4',
text: (a, b) => `_*¡${a}* asesinó brutalmente a *${b}!*_ 💀`
}
]

let handler = async (m, { conn, text, usedPrefix, command }) => {
const who = m.pn(getTarget(m, ''))

if (!who) {
await m.reply(`_Menciona a un usuario o responde a un mensaje para utilizar *${usedPrefix + command}*._`)
return false
}

const action = acciones.find(a => a.cmds.includes(command))
const caption = action.text(tag(m.sender), tag(who))

await conn.sendMessage(m.chat, {
video: { url: path.join(mediaPath, action.file) },
caption,
gifPlayback: true,
mentions: [m.sender, who]
}, { quoted: m })
}

handler.command = acciones.flatMap(a => a.cmds)
handler.group = true

export default handler