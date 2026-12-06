let handler = async (m, { conn, text, usedPrefix, command }) => {
  let txt = `
\`\`\`Hello @${m.sender.split('@')[0]}! Below I will provide you with both the contact of my creator and the official groups of the bot.\`\`\` 🌱

 🌷 \`Creator :\`
 • @50764866337
 
 🌾 \`Official Group 1 :\`
 • @120363146549758457
 
 🌿 \`Official Group 2 :\`
 • @120363396011370236
 
🌴 \`\`\`Remember to follow our channels to find out about updates to the bot, as well as general information and much message!\`\`\`

 🌲 \`Official channel 1 :\`
 • https://whatsapp.com/channel/0029Va6InNBFCCoM9xzKFG3G
`

  // Define group JIDs
  const groupJid1 = '120363146549758457@g.us';
  const groupJid2 = '120363396011370236@g.us';

  // Gather all mentioned users (sender + creator)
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
            groupJid: groupJid2,
          }
        ],
        externalAdReply: {
          title: global.wm || 'Bot Menu',
          body: 'Click here to follow our channel',
          mediaType: 1,
          previewType: 0,
          renderLargerThumbnail: true,
          thumbnail: fs.readFileSync('./storage/img/menu.jpg'),
          sourceUrl: "https://whatsapp.com/channel/0029Va6InNBFCCoM9xzKFG3G",
        }
      }
    }
  }, { quoted: m }); // Fallback quoted message if fkontak is not defined
}

handler.command = ['owner', 'creador', 'grupos', 'groups', 'creator'];
handler.help = ['owner', 'grupos'];
handler.tags = ['main'];

export default handler;