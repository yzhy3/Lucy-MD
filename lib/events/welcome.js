import axios from 'axios';

const API_BASE = 'https://marin-api.cc.cd';
const API_KEY = 'marin-api';

function toImageBuffer(data) {
  if (!data) throw new Error('Respuesta vacía de la API');
  if (Buffer.isBuffer(data)) return data;
  if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) return Buffer.from(data);
  if (typeof data === 'string') return Buffer.from(data, 'binary');
  if (typeof data === 'object' && Array.isArray(data.data)) {
    return Buffer.from(data.data);
  }
  throw new Error(`Tipo de dato no soportado para Buffer: ${typeof data}`);
}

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
  console.log('[welcome.js] Consultando API:', url);
  
  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 20000,
    validateStatus: () => true,
  });
  
  const contentType = String(response.headers?.['content-type'] || '');
  console.log('[welcome.js] Respuesta API:', { status: response.status, contentType });
  
  if (response.status >= 400 || contentType.includes('application/json')) {
    const rawMsg = Buffer.isBuffer(response.data) ?
      response.data.toString('utf8') :
      String(response.data ?? '');
    throw new Error(`API ${response.status}: ${rawMsg.slice(0, 200)}`);
  }
  
  return toImageBuffer(response.data);
}

export default async function handleGroupWelcome(sock, update) {
  console.log('[welcome.js] Evento recibido:', {
    id: update?.id,
    action: update?.action,
    participants: update?.participants,
  });
  
  const { id: groupJid, participants = [], action } = update || {};
  if (!groupJid || !['add', 'remove'].includes(action) || !Array.isArray(participants) || !participants.length) {
    console.log('[welcome.js] Ignorado por datos incompletos o acción distinta a add/remove');
    return;
  }
  
  const isFarewell = action === 'remove';
  const mode = isFarewell ? 'farewell' : 'welcome';
  
  let groupMetadata = { subject: 'Grupo', participants: [] };
  try {
    groupMetadata = await sock.groupMetadata(groupJid);
  } catch (err) {
    console.warn('[welcome.js] No se pudo obtener groupMetadata:', err?.message || err);
  }
  
  const groupName = groupMetadata?.subject || 'Grupo';
  const memberCount = Array.isArray(groupMetadata?.participants) ?
    groupMetadata.participants.length :
    0;
  
  for (const participant of participants) {
    const participantJid =
      typeof participant === 'string' ?
      participant :
      participant?.id || participant?.jid || participant?.phoneNumber || '';
    
    if (!participantJid) {
      console.log('[welcome.js] Participante sin JID válido:', participant);
      continue;
    }
    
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
      
      console.log(`[welcome.js] Tarjeta ${mode} enviada a ${groupJid} para ${cleanNumber}`);
    } catch (err) {
      console.error(`[welcome.js] Error al enviar tarjeta (${mode}):`, err?.message || err);
    }
  }
}