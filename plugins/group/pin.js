const duraciones = { 1: 86400, 7: 604800, 30: 2592000 }
const porDefecto = 1

const leerDias = texto => {
  const t = (texto || '').toLowerCase().trim()
  if (!t) return porDefecto
  if (/^24\s*h/.test(t)) return 1
  const dias = Number(t.match(/^(\d+)\s*d?/)?.[1])
  return duraciones[dias] ? dias : null
}

let handler = async (m, { conn, args, usedPrefix, command }) => {
  const desfijar = /^(un|des)/.test(command)

  if (!m.quoted) {
    await m.reply(`_Responde al mensaje que quieres ${desfijar ? 'desfijar' : 'fijar'}._`)
    return false
  }

  const dias = desfijar ? null : leerDias(args[0])
  if (!desfijar && !dias) {
    await m.reply('_Solo se puede fijar por *24h*, *7d* o *30d*._')
    return false
  }

  try {
    await conn.sendMessage(m.chat, desfijar
      ? { pin: m.quoted.key, type: 2 }
      : { pin: m.quoted.key, type: 1, time: duraciones[dias] })
    await m.react(global.reacciones?.success ?? '✅')
  } catch (e) {
    console.error(`❌ ${command}:`, e.message)
    await m.reply(global.messages.error)
    return false
  }
}

handler.command = ['fijar', 'desfijar']
handler.group = true
handler.admin = true
handler.botAdmin = true

export default handler
