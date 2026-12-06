let handler = async (m, { conn, text }) => {
  let txt = `
\`\`\`Hello @${m.sender.split('@')[0]}! Below I will provide you with both the contact of my creator and the official groups of the bot.\`\`\` 🌱

 🌷 \`Creator :\`
 • @50764866337
 
 🌾 \`Official Group 1 :\`
 • @120363146549758457
 
 🌿 \`Official Group 2 :\`
 • @120363396011370236
 
🌴 \`\`\`Remember to follow our channels to find out about updates to the bot, as well as general information and much more!\`\`\`

 🌲 \`Official channel 1 :\`
 • https://whatsapp.com/channel/0029Va6InNBFCCoM9xzKFG3G
`

  // IDs de los grupos
  const groupJid1 = '120363146549758457@g.us';
  const groupJid2 = '120363396011370236@g.us';

  // Array con los JIDs que deben ser mencionados en el texto
  const mentions = [m.sender, '50764866337@s.whatsapp.net'];

  await conn.relayMessage(m.chat, {
    extendedTextMessage: {
      text: txt,
      contextInfo: {
        mentionedJid: mentions,
        groupMentions: [
          {
            groupSubject: await conn.getName(groupJid1),
            groupJid: groupJid1,
          },
          {
            groupSubject: await conn.getName(groupJid2),
            groupJid2: groupJid2,
          }
        ],
        externalAdReply: {
          title: global.wm || 'Bot Menu',
          body: 'Canal Oficial',
          mediaType: 1,
          previewType: 0,
          renderLargerThumbnail: true,
          thumbnail: fs.readFileSync('./storage/img/menu.jpg'),
          sourceUrl: "https://whatsapp.com/channel/0029Va6InNBFCCoM9xzKFG3G",
        }
      }
    }
  }, { quoted: fkontak });
}

handler.command = ['owner', 'creador', 'grupos', 'groups', 'creator'];
handler.help = ['owner', 'grupos'];
handler.tags = ['main'];

export default handler;