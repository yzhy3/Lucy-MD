import os from 'os'

const formatUptime = (seconds) => {
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  return `${hrs}h ${mins}m ${secs}s`
}

let handler = async (m, { usedPrefix }) => {
  const totalMemMB = (os.totalmem() / 1024 / 1024).toFixed(0)
  const freeMemMB = (os.freemem() / 1024 / 1024).toFixed(0)
  const usedMemMB = totalMemMB - freeMemMB
  const cpuModel = os.cpus()?.[0]?.model || 'CPU del servidor'
  
  const info = [
    `*HOST PATROCINADOR — BOXMINE*`,
    ``,
    `• *Host:* BoxMine`,
    `• *Sistema:* ${os.platform()} (${os.arch()})`,
    `• *CPU:* ${cpuModel}`,
    `• *RAM:* ${usedMemMB} MB / ${totalMemMB} MB`,
    `• *Uptime:* ${formatUptime(os.uptime())}`,
    ``,
    `*Enlaces oficiales:*`,
    `• *Registro / Referido:* https://dash.boxmineworld.com/register?ref=ineXjLn1`,
    `• *Web:* https://boxmineworld.com`,
    `• *Discord:* https://discord.com/invite/boxmine-world-host-bot-651776838976143392`,
    `• *Instagram:* https://www.instagram.com/boxmineworld`,
    ``,
    `_Gracias a BoxMine por patrocinar el alojamiento del bot._`,
    `_Usa ${usedPrefix}brat <texto> para crear tu sticker._`
  ].join('\n')
  
  await m.reply(info)
}

handler.command = /^(host|boxmine|infohost|patrocinador)$/i
handler.help = ['host']
handler.tags = ['info']
handler.registered = true

export default handler