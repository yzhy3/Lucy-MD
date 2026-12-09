import fetch from 'node-fetch';

const GIPHY_API_KEY = process.env.GIPHY_API_KEY || 'Esc1VSRVekrjDD1XuethD8SOWdPOh0v4';
const STICKER_COUNT = 5;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const handler = async (m, { conn, text, usedPrefix, command }) => {
  const p = usedPrefix + command;
  
  if (!text) {
    return m.reply(`🔍 Uso: *${p} <término>*\nEjemplo: ${p} gato`);
  }
  
  await m.reply(`🔍 Buscando hasta ${STICKER_COUNT} stickers...`);
  
  try {
    const query = encodeURIComponent(text.trim());
    const url = `https://api.giphy.com/v1/stickers/search?api_key=${GIPHY_API_KEY}&q=${query}&limit=${STICKER_COUNT}&rating=g&lang=es`;
    
    const res = await fetch(url);
    const json = await res.json();
    
    if (!json.data || json.data.length === 0) {
      return m.reply('❌ No se encontraron stickers para ese término.');
    }
    
    const stickers = json.data.slice(0, STICKER_COUNT);
    let sentCount = 0;
    
    for (const sticker of stickers) {
      const webpUrl = sticker.images?.original?.webp || sticker.images?.fixed_height?.webp;
      if (!webpUrl) continue;
      
      const imgRes = await fetch(webpUrl);
      if (!imgRes.ok) continue;
      
      const buffer = Buffer.from(await imgRes.arrayBuffer());
      await conn.sendMessage(m.chat, { sticker: buffer }, { quoted: m });
      sentCount++;
      
      await sleep(500);
    }
    
    if (sentCount === 0) {
      return m.reply('❌ No se pudieron descargar los stickers.');
    }
  } catch (e) {
    console.error('[stickerly]', e);
    m.reply('❌ Error al buscar los stickers.');
  }
};

handler.command = /^(stickerly|buscarsticker|searchsticker)$/i;
export default handler;