import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const cleanId = (id) => String(id || '').split('@')[0].split(':')[0].replace(/\D/g, '')

function getParticipantIds(metadata) {
  const set = new Set()
  const list = Array.isArray(metadata?.participants) ? metadata.participants : []
  for (const p of list) {
    if (!p) continue
    if (typeof p === 'string') {
      const num = cleanId(p)
      if (num) set.add(num)
      continue
    }
    for (const candidate of [p.id, p.jid, p.lid, p.phoneNumber, p.pn]) {
      const num = cleanId(candidate)
      if (num) set.add(num)
    }
  }
  return set
}

let handler = async (m, { conn }) => {
  try {
    const isGroup = Boolean(m.isGroup || String(m.chat || '').endsWith('@g.us'))
    const groupMetadata = isGroup
      ? await conn.groupMetadata(m.chat).catch(() => null)
      : null
    const participantNumbers = getParticipantIds(groupMetadata)

    const mainConn = global.conn || conn
    const mainBotNum = cleanId(mainConn?.user?.id)
    const mainBotJid = mainBotNum ? `${mainBotNum}@s.whatsapp.net` : ''

    const basePath = path.join(__dirname, '../../Sessions')
    const subsPath = path.join(basePath, 'Subs')

    const getSubNumbers = () => {
      if (!fs.existsSync(subsPath)) return []
      return fs
        .readdirSync(subsPath, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .filter((entry) => fs.existsSync(path.join(subsPath, entry.name, 'creds.json')))
        .map((entry) => cleanId(entry.name))
        .filter((num) => num && num !== mainBotNum)
    }

    const subs = [...new Set(getSubNumbers())]
    const inGroupLines = []
    const mentions = []

    const getBotName = (jid) => {
      const settings = global.db?.data?.settings?.[jid] || {}
      return settings.namebot2 || settings.namebot || settings.botName || 'Bot'
    }

    if (mainBotNum && isGroup && participantNumbers.has(mainBotNum)) {
      const name = getBotName(mainBotJid)
      mentions.push(mainBotJid)
      inGroupLines.push(`- [Owner *${name}*] › @${mainBotNum}`)
    }

    for (const num of subs) {
      if (isGroup && participantNumbers.has(num)) {
        const jid = `${num}@s.whatsapp.net`
        const name = getBotName(jid)
        mentions.push(jid)
        inGroupLines.push(`- [Sub *${name}*] › @${num}`)
      }
    }

    const ownerCount = mainBotNum ? 1 : 0
    const totalSockets = ownerCount + subs.length

    let message = `ꕥ Números de Sockets activos *(${totalSockets})*\n\n`
    message += `ੈ❖‧₊˚ Principales › *${ownerCount}*\n`
    message += `ੈ✿‧₊˚ Subs › *${subs.length}*\n\n`

    if (isGroup) {
      message += `➭ *Bots en el grupo ›* ${inGroupLines.length}\n`
      if (inGroupLines.length) {
        message += `${inGroupLines.join('\n')}\n`
      }
    } else {
      message += `➭ *Usa este comando en un grupo para ver cuáles están aquí.*\n`
    }

    await conn.sendMessage(
      m.chat,
      {
        text: message.trim(),
        mentions,
        contextInfo: { mentionedJid: mentions }
      },
      { quoted: m }
    )
  } catch (e) {
    console.error('❌ Error en comando bots:', e)
    await m.reply('_Ocurrió un error al consultar los sockets activos._')
  }
}

handler.command = /^(bots|sockets)$/i
handler.help = ['bots', 'sockets']
handler.tags = ['serbot']
handler.registered = true

export default handlerimport fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const cleanId = (id) => String(id || '').split('@')[0].split(':')[0].replace(/\D/g, '')

function getParticipantIds(metadata) {
  const set = new Set()
  const list = Array.isArray(metadata?.participants) ? metadata.participants : []
  for (const p of list) {
    if (!p) continue
    if (typeof p === 'string') {
      const num = cleanId(p)
      if (num) set.add(num)
      continue
    }
    for (const candidate of [p.id, p.jid, p.lid, p.phoneNumber, p.pn]) {
      const num = cleanId(candidate)
      if (num) set.add(num)
    }
  }
  return set
}

let handler = async (m, { conn }) => {
  try {
    const isGroup = Boolean(m.isGroup || String(m.chat || '').endsWith('@g.us'))
    const groupMetadata = isGroup
      ? await conn.groupMetadata(m.chat).catch(() => null)
      : null
    const participantNumbers = getParticipantIds(groupMetadata)

    const mainConn = global.conn || conn
    const mainBotNum = cleanId(mainConn?.user?.id)
    const mainBotJid = mainBotNum ? `${mainBotNum}@s.whatsapp.net` : ''

    const basePath = path.join(__dirname, '../../Sessions')
    const subsPath = path.join(basePath, 'Subs')

    const getSubNumbers = () => {
      if (!fs.existsSync(subsPath)) return []
      return fs
        .readdirSync(subsPath, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .filter((entry) => fs.existsSync(path.join(subsPath, entry.name, 'creds.json')))
        .map((entry) => cleanId(entry.name))
        .filter((num) => num && num !== mainBotNum)
    }

    const subs = [...new Set(getSubNumbers())]
    const inGroupLines = []
    const mentions = []

    const getBotName = (jid) => {
      const settings = global.db?.data?.settings?.[jid] || {}
      return settings.namebot2 || settings.namebot || settings.botName || 'Bot'
    }

    if (mainBotNum && isGroup && participantNumbers.has(mainBotNum)) {
      const name = getBotName(mainBotJid)
      mentions.push(mainBotJid)
      inGroupLines.push(`- [Owner *${name}*] › @${mainBotNum}`)
    }

    for (const num of subs) {
      if (isGroup && participantNumbers.has(num)) {
        const jid = `${num}@s.whatsapp.net`
        const name = getBotName(jid)
        mentions.push(jid)
        inGroupLines.push(`- [Sub *${name}*] › @${num}`)
      }
    }

    const ownerCount = mainBotNum ? 1 : 0
    const totalSockets = ownerCount + subs.length

    let message = `ꕥ Números de Sockets activos *(${totalSockets})*\n\n`
    message += `ੈ❖‧₊˚ Principales › *${ownerCount}*\n`
    message += `ੈ✿‧₊˚ Subs › *${subs.length}*\n\n`

    if (isGroup) {
      message += `➭ *Bots en el grupo ›* ${inGroupLines.length}\n`
      if (inGroupLines.length) {
        message += `${inGroupLines.join('\n')}\n`
      }
    } else {
      message += `➭ *Usa este comando en un grupo para ver cuáles están aquí.*\n`
    }

    await conn.sendMessage(
      m.chat,
      {
        text: message.trim(),
        mentions,
        contextInfo: { mentionedJid: mentions }
      },
      { quoted: m }
    )
  } catch (e) {
    console.error('❌ Error en comando bots:', e)
    await m.reply('_Ocurrió un error al consultar los sockets activos._')
  }
}

handler.command = /^(bots|sockets)$/i
handler.help = ['bots', 'sockets']
handler.tags = ['serbot']
handler.registered = true

export default handler