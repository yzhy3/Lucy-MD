import { getTarget, tag } from '../../lib/simple.js'

const tipos = {
  gay: ['homosexual', '🏳️‍🌈'],
  lesbiana: ['lesbiana', '🏳️‍🌈'],
  imbecil: ['imbécil', '😹'],
  gilipollas: ['gilipollas', '🤡'],
  cacorro: ['cacorro', '💅'],
  feo: ['feo', '🤢']
}

const frasesShip = [
  [90, 'son almas gemelas', '💞'],
  [70, 'hacen una buena pareja', '💘'],
  [50, 'podría funcionar', '💛'],
  [30, 'mejor como amigos', '🤝'],
  [0, 'mejor ni lo intenten', '💔']
]

async function ship(m, conn, usedPrefix) {
  const mencionados = (m.mentionedJid || []).map(j => m.pn(j))
  let [a, b] = mencionados.length >= 2 ? mencionados : [m.sender, m.pn(getTarget(m, ''))]
  
  if (!b) return m.reply(`_Menciona a alguien o responde su mensaje_`)
  if (a === b) return m.reply('_No puedes shippearte contigo mismo, rarito._ 💀')
  
  const porcentaje = Math.floor(Math.random() * 101)
  const [, frase, emoji] = frasesShip.find(([min]) => porcentaje >= min)
  return conn.sendMessage(m.chat, {
    text: `_*${tag(a)}* y *${tag(b)}* tienen un *${porcentaje}%* de compatibilidad, ${frase}._ ${emoji}`,
    mentions: [a, b]
  }, { quoted: m })
}

let handler = async (m, { conn, text, command, usedPrefix }) => {
  if (command === 'ship') return ship(m, conn, usedPrefix)
  
  const who = getTarget(m, '') || m.sender
  const porcentaje = Math.floor(Math.random() * 1000) + 1
  const [nombre, emoji] = tipos[command]
  
  const reply = who === m.sender || m.pn(who) === m.sender ?
    `*_¡Eres ${porcentaje}% ${nombre}!_* ${emoji}` :
    `*_${tag(m.pn(who))} es ${porcentaje}% ${nombre}._* ${emoji}`
  
  await conn.sendMessage(m.chat, { text: reply, mentions: [m.pn(who)] }, { quoted: m })
}

handler.command = [...Object.keys(tipos), 'ship']

export default handler