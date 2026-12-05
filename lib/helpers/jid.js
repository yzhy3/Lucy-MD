const isPn = jid => typeof jid === 'string' && jid.endsWith('@s.whatsapp.net')

export function normalizeJid(jid) {
  if (typeof jid !== 'string') return null

  return jid
    .replace(/@c\.us$/, '@s.whatsapp.net')
    .replace(/:\d+@/, '@')
}

export const jidNumber = jid =>
  typeof jid === 'string' ? jid.split('@')[0].split(':')[0] : ''

export function jidFromMessage(msg, botJid) {
  const key = msg?.key
  if (!key?.remoteJid) return null

  if (key.fromMe) return normalizeJid(botJid)

  const isGroup = key.remoteJid.endsWith('@g.us')
  const candidates = (isGroup
    ? [key.participantAlt, key.participant]
    : [key.remoteJidAlt, key.remoteJid]
  ).map(normalizeJid).filter(Boolean)

  return candidates.find(isPn) ?? candidates[0] ?? null
}

export function jidFromEvent(value) {
  if (!value) return null

  if (typeof value === 'string') {
    return normalizeJid(value)
  }

  if (typeof value === 'object') {
    const jid = isPn(value.phoneNumber) ? value.phoneNumber : value.id ?? value.jid
    return normalizeJid(jid)
  }

  return null
}
