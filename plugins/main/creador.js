let handler = async (m, { conn, text }) => {
  let txt = `
\`\`\`Hello @${m.sender.split('@')[0]}! Below I will provide you with both the contact of my creator and the official groups of the bot.\`\`\` 🌱

 🌷 \`Creator :\`
 • @50764866337
 
 🌾 \`Official Group 1 :\`
 • @@g.us
 
 🌿 \`Official Group 2 :\`
 • @@g.us
 
🌴 \`\`\`Remember to follow our channels to find out about updates to the bot, as well as general information and much more!\`\`\`

 🌲 \`Official channel 1 :\`
 •
 
`

const text = _text.trim()
const mentions = [m.sender]

  conn.relayMessage(m.chat, {
    extendedTextMessage: {
      text: txt,
      contextInfo: {
        mentionedJid: metions(txt),
        groupMentions: [
        {
          groupSubject: await conn.getName(`120363146549758457@g.us`),
          groupJid: `120363146549758457@g.us`,
        },
        {
          groupSubject: await conn.getName(`120363396011370236@g.us`),
          groupJid: `120363396011370236@g.us`,
        }, ],
        externalAdReply: {
          title: wm,
          mediaType: 1,
          previewType: 0,
          renderLargerThumbnail: true,
          thumbnail: fs.readFileSync('./storage/img/menu.jpg'),
          sourceUrl: "https://whatsapp.com/channel/0029Va6InNBFCCoM9xzKFG3G",
        }
      },
      mentions: [m.sender]
    }
  }, { quoted: fkontak });
}
handler.command = ['owner', 'creador', 'grupos', 'groups', 'creator']
handler.help = ['owner', 'grupos']
handler.tags = ['main']
export default handler