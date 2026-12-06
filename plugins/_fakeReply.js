import fetch from 'node-fetch';

let handler = async (m, { conn }) => {
  if (!m.sender) return;
  
  let pp = await conn.profilePictureUrl(m.sender, 'image').catch(_ => 'https://i.ibb.co/1ZxrXKJ/avatar-contact.jpg');
  
  let link_ = global.link_ || 'https://whatsapp.com/channel/0029Va6InNBFCCoM9xzKFG3G';
  let botName = global.botName || 'Bot';
  let packname = global.packname || 'Sticker Pack';
  let imagen0 = global.imagen0 || pp;
  
  global.rpl = {
    contextInfo: {
      externalAdReply: {
        mediaUrl: link_,
        mediaType: 'VIDEO',
        description: 'support group',
        title: packname,
        body: 'grupo de soporte',
        thumbnailUrl: pp,
        sourceUrl: link_
      }
    }
  };
  
  let userName = global.db?.data?.users?.[m.sender]?.name || 'Usuario';
  
  global.fkontak = {
    key: {
      participant: '0@s.whatsapp.net',
      remoteJid: 'status@broadcast'
    },
    message: {
      contactMessage: {
        displayName: `${userName}`,
        vcard: `BEGIN:VCARD\nVERSION:3.0\nN:XL;${botName},;;;\nFN:${botName},\nitem1.TEL;waid=${m.sender.split("@")[0]}:${m.sender.split("@")[0]}\nitem1.X-ABLabell:Ponsel\nEND:VCARD`,
        jpegThumbnail: imagen0,
        thumbnail: imagen0,
        sendEphemeral: true
      }
    }
  };
}

handler.before = async (m, { conn }) => {
  return await handler(m, { conn });
};

export default handler;