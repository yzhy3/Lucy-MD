import fs from 'fs'
import { fileURLToPath } from 'url'
import moment from 'moment-timezone'
import os from 'os'

const banner = fileURLToPath(new URL('../storage/img/menu.jpg', import.meta.url))

/* ──────────────────────────────────────────────
   TAGS (puedes agregar más si quieres)
────────────────────────────────────────────── */
const tags = {
  main: 'Acerca de',
  bebot: 'Sub - Bots',
  econ: 'Level and Economy',
  rg: 'Registro',
  sticker: 'Stickers',
  img: 'Imagen',
  prem: 'Premium',
  group: 'Gestión de grupos',
  nable: 'En/Disable opciones',
  nime: 'Anime',
  rnime: 'Anime React',
  dl: 'Downloads',
  tools: 'Tools',
  fun: 'Fun / Random',
  cmd: 'Database',
  nsfw: 'NSFW +18',
  ansfw: 'NSFW Anime',
  owner: 'Developer',
  advanced: 'Advanced'
}

/* ──────────────────────────────────────────────
   HELPERS
────────────────────────────────────────────── */
function ucapan() {
  const time = moment.tz('America/Los_Angeles').format('HH')
  if (time >= 18) return 'Good night. 🌃'
  if (time >= 15) return 'Good afternoon. 🌇'
  if (time >= 10) return 'Good afternoon. 🌇'
  if (time >= 4) return 'Good morning. ⛅'
  return 'Hello.'
}

function clockString(ms) {
  const h = isNaN(ms) ? '--' : Math.floor(ms / 3600000)
  const m = isNaN(ms) ? '--' : Math.floor(ms / 60000) % 60
  const s = isNaN(ms) ? '--' : Math.floor(ms / 1000) % 60
  return [h, 'h ', m, 'm ', s, 's'].map(v => v.toString().padStart(2, '0')).join('')
}

const ownerName = () => [].concat(global.config?.owner)?.[0]?.name ?? 'Owner'

/* ──────────────────────────────────────────────
   HANDLER
────────────────────────────────────────────── */
let handler = async (m, { conn, usedPrefix, user, chat }) => {
  try {
    m.react('🧝')
    
    const p = usedPrefix
    const name = user?.name || m.pushName || await conn.getName(m.sender)
    const platform = os.platform()
    const uptime = clockString(process.uptime() * 1000)
    const totalfeatures = Object.values(global.plugins || {}).filter(v => v.help && v.tags).length
    const totalreg = Object.keys(global.db?.data?.users || {}).length
    const rtotalreg = Object.values(global.db?.data?.users || {}).filter(u => u.registered).length
    const mode = global.opts?.self ? 'Private' : 'Public'
    const botName = global.config?.bot?.name || 'Bot'
    const version = global.config?.bot?.version || '1.0.0'
    
    // ─── Construir help desde plugins (DINÁMICO) ───
    let help = Object.values(global.plugins || {})
      .filter(plugin => !plugin.disabled)
      .map(plugin => ({
        help: Array.isArray(plugin.help) ? plugin.help : [plugin.help],
        tags: Array.isArray(plugin.tags) ? plugin.tags : [plugin.tags],
        prefix: 'customPrefix' in plugin,
        diamond: plugin.diamond,
        premium: plugin.premium,
        enabled: !plugin.disabled
      }))
    
    // Agregar tags que existan en plugins pero no en la lista
    for (let plugin of help) {
      if (plugin?.tags) {
        for (let tag of plugin.tags) {
          if (tag && !(tag in tags)) tags[tag] = tag
        }
      }
    }
    
    // Si el chat no tiene nsfw, ocultamos esas categorías
    if (!chat?.nsfw) {
      delete tags.nsfw
      delete tags.ansfw
    }
    
    // ─── Template estilo Sylphiette ───
    const before = `
「 ${botName} ㊎ 」

 round Hello @${m.sender.split('@')[0]}, ${ucapan()}

  乂 \`U  S  E  R\`
  
≡ 🌴 \`Name :\` ${name}
≡ 🌱 \`Coins :\` ${user?.coins ?? 0}
≡ 🌾 \`Role :\` ${user?.role ?? 'Novato'}
≡ 🌷 \`Level :\` ${user?.level ?? 0}
≡ 🌿 \`Xp :\` ${user?.exp ?? 0}
≡ 💎 \`Diamonds :\` ${user?.diamonds ?? 0}
 
  乂 \`I  N  F  O\`
  
≡ \`Bot Name :\` ${botName}
≡ \`Platform :\` ${platform}
≡ \`Type :\` NodeJs
≡ \`Creator :\` ${ownerName()}
≡ \`Baileys :\` Multi - Device
≡ \`Prefix :\` [ *${p}* ]
≡ \`Uptime :\` ${uptime}
≡ \`Bot status :\` ${mode}
≡ \`Database :\` ${rtotalreg} - ${totalreg}
≡ \`Version :\` ${version}
  
\`🌱 ¿Some command has error? ¡Report it to the developer! 🦦\`
  
  乂 \`I N F O   C M D\`

\`${totalfeatures}\` _Commands available for use_
  
  乂 \`I N F O   M E N U\`
 
≡ 🌄 \`Premium :\` 🪙
≡ 🌳 \`Diamond :\` 💎
`.trimStart()
    
    const header = `乂 \`%category\`\n`
    const body = `	◦  \`%cmd\` %isdiamond %isPremium\n`
    const footer = `\n`
    const after = `\n${botName} | Powered By ${ownerName()}`
    
    // ─── Armar el texto del menú ───
    let _text = [
      before,
      ...Object.keys(tags).map(tag => {
        return header.replace(/%category/g, tags[tag]) + '\n' + [
          ...help
          .filter(menu => menu.tags && menu.tags.includes(tag) && menu.help)
          .map(menu => {
            return menu.help.map(helpCmd => {
              return body
                .replace(/%cmd/g, menu.prefix ? helpCmd : p + helpCmd)
                .replace(/%isdiamond/g, menu.diamond ? '💎' : '')
                .replace(/%isPremium/g, menu.premium ? '🪙' : '')
                .trim()
            }).join('\n')
          }),
          footer
        ].join('\n')
      }),
      after
    ].join('\n')
    
    const text = _text.trim()
    const mentions = [m.sender]
    
    // ─── Envío estilo Sylphiette (texto + externalAdReply) ───
    const message = {
      text,
      contextInfo: {
        mentionedJid: mentions,
        isForwarded: true,
        forwardingScore: 999,
        externalAdReply: {
          title: `${name}, Thanks for using ${botName}`,
          body: botName,
          thumbnail: fs.existsSync(banner) ? fs.readFileSync(banner) : null,
          sourceUrl: '',
          mediaType: 1,
          renderLargerThumbnail: true
        }
      }
    }
    
    // Si no hay thumbnail válido, lo quitamos
    if (!message.contextInfo.externalAdReply.thumbnail) {
      delete message.contextInfo.externalAdReply.thumbnail
    }
    
    await conn.sendMessage(m.chat, message)
    
  } catch (e) {
    console.error('[MENU] Error:', e)
    await conn.sendMessage(m.chat, { text: '❎ Lo sentimos, el menú tiene un error\n\n' + e })
  }
}

handler.command = /^(menu|help|ayuda|comandos|menú|\?)$/i
handler.help = ['menu', 'help', 'ayuda']
handler.tags = ['main']

export default handler