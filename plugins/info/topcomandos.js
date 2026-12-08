function coincideCommand(plugin, command) {
  const commands = Array.isArray(plugin.command)
    ? plugin.command
    : [plugin.command]

  return commands.some(c => {
    if (c instanceof RegExp) {
      c.lastIndex = 0
      return c.test(command)
    }
    return typeof c === 'string' &&
      c.toLowerCase() === command
  })
}

let handler = async (m) => {
  if (!m.isGroup)
    return m.reply('❌ Este comando solo funciona en grupos.')

  const chat = global.db.data.chats[m.chat]
  const stats = chat.commandStats || {}

  const top = Object.entries(stats)
    .map(([jid, data]) => ({
      jid,
      nombre: data.nombre || jid.split('@')[0],
      total: data.total || 0
    }))
    .filter(u => u.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10)

  if (!top.length)
    return m.reply('📊 Todavía no hay estadísticas de comandos.')

  let texto = `╭━━━〔 🏆 TOP COMANDOS 〕━━━╮\n`
  texto += `┃ 📍 ${m.groupMetadata?.subject || 'Grupo'}\n`
  texto += `┣━━━━━━━━━━━━━━━━━━\n`

  top.forEach((u, i) => {
    const puesto = ['🥇', '🥈', '🥉'][i] || `${i + 1}.`

    texto += `┃\n`
    texto += `┃ ${puesto} ${u.nombre}\n`
    texto += `┃ ⚡ ${u.total} comandos usados\n`
  })

  const total = Object.values(stats)
    .reduce((sum, u) => sum + (u.total || 0), 0)

  texto += `┃\n┣━━━━━━━━━━━━━━━━━━\n`
  texto += `┃ 👥 Usuarios: ${top.length}\n`
  texto += `┃ 📊 Total: ${total} usos\n`
  texto += `╰━━━━━━━━━━━━━━━━━━╯`

  await m.reply(texto)
}

handler.command = ['topcomandos', 'topcmd']

handler.before = async function (m, { chat }) {
  if (!m.isGroup || m.fromMe || !m.sender || !m.text)
    return

  const body = m.text.trim()
  const prefix = global.config.prefixes.find(
    p => body.startsWith(p)
  )

  if (!prefix) return

  const match = body.slice(prefix.length)
    .trim()
    .match(/^(\S+)/)

  if (!match) return

  const command = match[1].toLowerCase()

  // No contar el propio ranking
  if (['topcomandos', 'topcmd'].includes(command))
    return

  // Comprobar que el comando exista en los plugins
  const existe = Object.values(global.plugins || {})
    .some(plugin =>
      plugin?.command &&
      coincideCommand(plugin, command)
    )

  if (!existe) return

  chat.commandStats ||= {}

  const jid = m.sender

  chat.commandStats[jid] ||= {
    nombre: m.pushName || jid.split('@')[0],
    total: 0
  }

  const user = chat.commandStats[jid]

  user.nombre = m.pushName || user.nombre
  user.total += 1
}

export default handler
  