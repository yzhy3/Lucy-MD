import { tag, isBotJid } from '../../lib/simple.js'

const maximo = 10
const medallas = ['🥇', '🥈', '🥉']

let handler = async (m, { conn }) => {
  if (!m.isGroup) return m.reply(global.messages.group)

  const users = global.db.data.users
  const miembros = new Set((m.participants || []).flatMap(p => [p.id, p.jid, p.phoneNumber]).filter(Boolean).map(j => m.pn(j)))

  const ranking = [...miembros]
    .filter(jid => !isBotJid(conn, jid) && users[jid]?.registered)
    .map(jid => [jid, (users[jid].coins || 0) + (users[jid].bank || 0)])
    .filter(([, total]) => total > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, maximo)

  if (!ranking.length) return m.reply('_Nadie en este grupo tiene monedas todavía, puro pobre aquí._ 😹')

  const lineas = ranking.map(([jid, total], i) => `- _${i + 1}. *${tag(jid)}* 💰 *${total}* monedas_ ${medallas[i] || ''}`.trimEnd())
  return m.reply(`_Los más ricos del grupo 💰 :_\n\n${lineas.join('\n')}`, { mentions: ranking.map(([jid]) => jid) })
}

handler.command = ['leaderboard', 'lb', 'ricos', 'ranking']
handler.help = ['ricos']
handler.tags = ['eco']

export default handler
