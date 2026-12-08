
let handler = async (m, { args }) => {
  const chats = global.db.data.chats || {}
  const globalMode = args[0]?.toLowerCase() === 'global'

  if (!globalMode && !m.isGroup)
    return m.reply('❌ Utiliza .actividad global en privado.')

  const ahora = Date.now()
  const periodo = args[0]?.toLowerCase() === 'hoy'
    ? 86400000
    : args[0]?.toLowerCase() === 'semana'
      ? 604800000
      : args[0]?.toLowerCase() === 'mes'
        ? 2592000000
        : Infinity

  const desde = periodo === Infinity ? 0 : ahora - periodo

  let mensajes = 0
  let comandos = 0
  const usuarios = new Set()
  const grupos = new Set()
  const porHora = Array(24).fill(0)
  const ranking = {}

  for (const [chatId, chat] of Object.entries(chats)) {
    if (!globalMode && chatId !== m.chat) continue

    const registros = chat.activityStats || {}

    for (const [jid, data] of Object.entries(registros)) {
      let registrosUsuario = data.events || []

      for (const evento of registrosUsuario) {
        if (evento.time < desde) continue

        mensajes++
        usuarios.add(jid)
        grupos.add(chatId)

        const hora = new Date(evento.time).getHours()
        porHora[hora]++

        ranking[jid] = (ranking[jid] || 0) + 1
      }
    }

    const commandStats = chat.commandStats || {}

    for (const data of Object.values(commandStats)) {
      comandos += data.total || 0
    }
  }

  if (!mensajes && !comandos)
    return m.reply(
      '📊 Todavía no hay actividad registrada.\n' +
      'Los registros comienzan al instalar el sistema.'
    )

  const top = Object.entries(ranking)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)

  let texto = `╭━━〔 📊 ACTIVIDAD 〕━━╮\n`
  texto += `┃ 🌎 ${globalMode ? 'Global' : 'Grupo'}\n`
  texto += `┣━━━━━━━━━━━━━━━━━━\n`
  texto += `┃ 💬 Mensajes: ${mensajes}\n`
  texto += `┃ ⚡ Comandos: ${comandos}\n`
  texto += `┃ 👥 Usuarios activos: ${usuarios.size}\n`
  texto += `┃ 🏘️ Grupos: ${globalMode ? grupos.size : 1}\n`

  texto += `┃\n┃ 🏆 TOP ACTIVIDAD\n`

  top.forEach(([jid, total], i) => {
    texto += `┃ ${i + 1}. ${jid.split('@')[0]}\n`
    texto += `┃    💬 ${total} mensajes\n`
  })

  const horaMax = Math.max(...porHora)
  const horaPico = porHora.indexOf(horaMax)

  texto += `┃\n┣━━━━━━━━━━━━━━━━━━\n`
  texto += `┃ 🔥 Hora más activa: ${horaPico}:00\n`
  texto += `╰━━━━━━━━━━━━━━━━━━╯`

  await m.reply(texto)
}

handler.command = ['actividad']
handler.owner = true

export default handler
