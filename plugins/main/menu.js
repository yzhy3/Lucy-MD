import fs from 'fs'
import { fileURLToPath } from 'url'
import os from 'os'
import sharp from 'sharp'

const banner = fileURLToPath(new URL('../storage/img/menu.jpg', import.meta.url))
const thumbPath = fileURLToPath(new URL('../storage/img/doc_image.jpg', import.meta.url))

/* ──────────────────────────────────────────────
   TAGS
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
  const h = new Date().getHours()
  if (h >= 18) return 'Good night. 🌃'
  if (h >= 15) return 'Good afternoon. 🌇'
  if (h >= 10) return 'Good afternoon. 🌇'
  if (h >= 4) return 'Good morning. ⛅'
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
    const botName = global.config?.bot?.name || global.wm || 'Sylphiette'
    const version = global.config?.bot?.version || '1.0.0'
    
    // ─── Help dinámico desde plugins ───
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
    
    for (let plugin of help) {
      if (plugin?.tags) {
        for (let tag of plugin.tags) {
          if (tag && !(tag in tags)) tags[tag] = tag
        }
      }
    }
    
    // Ocultar NSFW si el chat no lo tiene activo
    if (!chat?.nsfw) {
      delete tags.nsfw
      delete tags.ansfw
    }
    
    // ─── Template ───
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
    
    // ─── Envío estilo documento (Sylphiette) ───
    try {
      if (!fs.existsSync(banner)) {
        return conn.sendMessage(m.chat, { text, mentions })
      }
      
      const img = fs.readFileSync(banner)
      
      let jpegThumbnail
      if (fs.existsSync(thumbPath)) {
        jpegThumbnail = await sharp(thumbPath).resize(400, 400).toBuffer()
      } else {
        jpegThumbnail = await sharp(banner).resize(400, 400).toBuffer()
      }
      
      await conn.sendMessage(m.chat, {
        document: img,
        fileName: `${botName}`,
        mimetype: 'image/png',
        caption: text,
        fileLength: 1900,
        jpegThumbnail,
        contextInfo: {
          mentionedJid: mentions,
          isForwarded: true,
          forwardingScore: 999,
          externalAdReply: {
            title: '',
            body: `あ ${botName}`,
            thumbnail: img,
            sourceUrl: '',
            mediaType: 1,
            renderLargerThumbnail: true
          }
        }
      })
    } catch (e) {
      console.error('[MENU] Error enviando documento:', e)
      await conn.sendMessage(m.chat, { text, mentions })
    }
    
  } catch (e) {
    console.error('[MENU] Error:', e)
    await conn.sendMessage(m.chat, { text: '❎ Lo sentimos, el menú tiene un error\n\n' + String(e) })
  }
}

handler.command = /^(menu|help|ayuda|comandos|menú|\?)$/i
handler.help = ['menu', 'help', 'ayuda']
handler.tags = ['main']

export default handler