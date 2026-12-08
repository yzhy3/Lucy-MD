import os from 'os'

const HOST_IMAGE_URL = 'https://boxmineworld.com/images/Logo.png'

const formatUptime = (seconds) => {
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  return `${hrs}h ${mins}m ${secs}s`
}

let handler = async (m, { conn, usedPrefix }) => {
  const totalMemMB = (os.totalmem() / 1024 / 1024).toFixed(0)
  const freeMemMB = (os.freemem() / 1024 / 1024).toFixed(0)
  const usedMemMB = totalMemMB - freeMemMB
  const cpuModel = os.cpus()?.[0]?.model || 'CPU del servidor'

  const caption = [
    `*HOST BOXMINEWORLD*`,
    ``,
    `• *Host:* BoxMine`,
    `• *Sistema:* ${os.platform()} (${os.arch()})`,
    `• *CPU:* ${cpuModel}`,
    `• *RAM:* ${usedMemMB} MB / ${totalMemMB} MB`,
    `• *Uptime:* ${formatUptime(os.uptime())}`,
    ``,
    `*Enlaces importantes:*`,
    `• *Registro:* https://dash.boxmineworld.com/register?ref=ineXjLn1`,
    `• *Discord:* https://discord.com/invite/boxmine-world-host-bot-651776838976143392`,
    `• *Instagram:* https://www.instagram.com/boxmineworld`
  ].join('\n')

  try {
    await conn.sendMessage(
      m.chat,
      {
        image: { url: HOST_IMAGE_URL },
        caption
      },
      { quoted: m }
    )
  } catch (e) {
    console.error('❌ Error enviando imagen de BoxMineWorld:', e)
    await m.reply(caption)
  }
}

handler.command = /^(host|boxmine|boxmineworld|infohost|patrocinador)$/i
handler.help = ['host']
handler.tags = ['info']
handler.registered = true

export default handler