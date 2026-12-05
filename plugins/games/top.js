import { tag } from '../../lib/simple.js'

const emojis = ['🍒', '🍑', '🍆', '🔥', '👑', '💫', '🌟', '✨', '💋', '😈', '🥵', '💦']

let handler = async (m, { conn, args, participants }) => {
  if (!participants.length) return m.reply('_Este grupo no tiene participantes._')

  const topText = args.join(' ')
  if (!topText) return m.reply('_Escribe un texto para tu top._')

  let top10 = []
  if (participants.length < 10) {
    for (let i = 0; i < 10; i++) top10.push(participants[Math.floor(Math.random() * participants.length)])
  } else {
    top10 = [...participants].sort(() => Math.random() - 0.5).slice(0, 10)
  }

  let texto = ` - 「 *_TOP 10 ${topText.toUpperCase()}_ 」*\n\n`
  const mentions = []

  top10.forEach((p, i) => {
    const e = emojis[Math.floor(Math.random() * emojis.length)]
    const jid = p.phoneNumber || p.id
    mentions.push(jid)
    texto += `  - *_${i + 1}._* ${e} _*${tag(jid)}*_ ${e}\n`
  })

  await conn.sendMessage(m.chat, { text: texto, mentions }, { quoted: m })
}

handler.command = ['top', 'top10']
handler.group = true

export default handler
