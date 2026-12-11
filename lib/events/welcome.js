import axios from 'axios';

const API_BASE = 'https://marin-api.cc.cd';
const API_KEY = 'marin-api';

export async function fetchWelcomeCardBuffer({
  groupName = 'Grupo',
  number = '',
  memberCount = 0,
  avatarUrl = '',
  legend = '',
  mode = 'welcome',
}) {
  const params = new URLSearchParams({
    apiKey: API_KEY,
    groupName: String(groupName || 'Grupo'),
    mode: mode === 'farewell' ? 'farewell' : 'welcome',
  });
  
  if (number) params.set('number', String(number));
  if (Number(memberCount) > 0) params.set('memberCount', String(memberCount));
  if (avatarUrl) params.set('avatarUrl', String(avatarUrl));
  if (legend) params.set('legend', String(legend));
  
  const url = `${API_BASE}/api/maker/welcome?${params.toString()}`;
  
  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 20000,
  });
  
  return Buffer.from(response.data);
}

export default async function handleGroupWelcome(sock, update) {
  const { id: groupJid, participants = [], action } = update || {};
  if (!groupJid || !['add', 'remove'].includes(action) || !participants.length) return;
  
  const isFarewell = action === 'remove';
  const mode = isFarewell ? 'farewell' : 'welcome';
  
  let groupMetadata = { subject: 'Grupo', participants: [] };
  try {
    groupMetadata = await sock.groupMetadata(groupJid);
  } catch {}
  
  const groupName = groupMetadata?.subject || 'Grupo';
  const memberCount = Array.isArray(groupMetadata?.participants) ?
    groupMetadata.participants.length :
    0;
  
  for (const participantJid of participants) {
    if (!participantJid) continue;
    
    const cleanNumber = String(participantJid).split('@')[0].split(':')[0];
    
    let avatarUrl = '';
    try {
      avatarUrl = (await sock.profilePictureUrl(participantJid, 'image')) || '';
    } catch {
      avatarUrl = '';
    }
    
    const legend = isFarewell ?
      '¡Hasta pronto!' :
      `¡Bienvenido(a) a ${groupName}!`;
    
    try {
      const cardBuffer = await fetchWelcomeCardBuffer({
        groupName,
        number: cleanNumber,
        memberCount,
        avatarUrl,
        legend,
        mode,
      });
      
      await sock.sendMessage(groupJid, {
        image: cardBuffer,
        caption: isFarewell ?
          `Sayonara @${cleanNumber}` :
          `¡Bienvenido(a) @${cleanNumber} a *${groupName}*!`,
        mentions: [participantJid],
      });
    } catch (err) {
      console.error(`[welcome.js] Error al enviar tarjeta (${mode}):`, err?.message || err);
    }
  }
}