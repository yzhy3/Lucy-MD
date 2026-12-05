import chalk from 'chalk'
import { jidNumber } from './helpers/jid.js'

const ruido = [
  /^Closing session/,
  /^Opening session/,
  /^Removing old closed session/,
  /^Closing open session in favor/,
  /^Decrypted message with closed session/,
  /^Session already (closed|open)/,
  /^Migrating session/
]

for (const metodo of ['log', 'info', 'warn']) {
  const original = console[metodo].bind(console)
  console[metodo] = (...args) => {
    if (typeof args[0] === 'string' && ruido.some(r => r.test(args[0]))) return
    original(...args)
  }
}

const etiquetas = {
  imageMessage: '[Imagen] 🖼️',
  videoMessage: '[Video] 🎬',
  stickerMessage: '[Sticker] ✨',
  documentMessage: '[Documento] 📄',
  contactMessage: '[Contacto] 📇'
}

function getContent(m) {
  if (m.mtype === 'audioMessage') return m.msg?.ptt ? '[Mensaje de voz] 🎤' : '[Audio] 🎵'
  if (m.text && ['conversation', 'extendedTextMessage'].includes(m.mtype)) return m.text
  return etiquetas[m.mtype] ?? `[${m.mtype}] 💬`
}

export async function logMessage(m) {
  try {
    const senderName = m.pushName || jidNumber(m.sender)
    const senderNumber = '+' + jidNumber(m.sender)
    const chatName = m.isGroup ? m.groupMetadata?.subject || m.chat : ''

    let content = getContent(m)
    if (content.length > 100) content = content.slice(0, 100) + '...'

    const user = global.db?.data?.users?.[m.sender] || {}

    const coins = user.coins || 0
    const diamonds = user.diamonds || 0
    const exp = user.exp || 0
    const level = user.level || 1
    const role = user.role || 'Novato'

    const ts = m.messageTimestamp
    const seconds = typeof ts === 'object' ? ts?.toNumber?.() ?? ts?.low : Number(ts)
    const msgDate = new Date(seconds ? seconds * 1000 : Date.now())
    const hours = msgDate.getHours().toString().padStart(2, '0')
    const minutes = msgDate.getMinutes().toString().padStart(2, '0')
    const timestamp = `${hours}:${minutes}`

    console.log(chalk.cyan('╭━━━━━━━━━━━━━━━━━'))
    if (m.isGroup) console.log(chalk.magenta(`┃ Grupo: ${chatName} 👥`))
    console.log(chalk.blueBright(`┃ Número: ${senderNumber} 📞`))
    console.log(chalk.yellow(`┃ Usuario: ${senderName} 👤`))
    console.log(chalk.whiteBright(`┃ Mensaje: ${content}`))
    console.log(chalk.whiteBright(`┃ Hora: ${timestamp} ⏰`))
    console.log(chalk.cyan('┃━━━━━━━━━━━━━━━━━'))
    console.log(`┃ Monedas: ${coins} 🪙`)
    console.log(`┃ Diamantes: ${diamonds} 💎`)
    console.log(`┃ Exp: ${exp} ✨`)
    console.log(`┃ Nivel: ${level} 📈`)
    console.log(`┃ Rol: ${role} 🏷️`)
    console.log(chalk.cyan('╰━━━━━━━━━━━━━━━━━\n'))
  } catch (e) {
    console.log('❌ Error logMessage:', e)
  }
}
