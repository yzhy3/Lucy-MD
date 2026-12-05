import { chatFeatures, botFeatures, featureAliases, featureMenu } from '../../lib/features.js'
import { caja, separador } from '../../lib/helpers/caja.js'

const orden = featureMenu.map(([f]) => f)
const nombreVisible = Object.fromEntries(featureMenu)
const mostrar = f => nombreVisible[f] ?? f

let handler = async (m, { args, command, chat, settings, usedPrefix }) => {
  const enable = ['on', 'enable'].includes(command)
  const type = (args[0] || '').toLowerCase()

  if (!type) {
    const todas = [...new Set([...orden,...chatFeatures, ...botFeatures])]
      .filter(f => botFeatures.includes(f) || (m.isGroup && chatFeatures.includes(f)))

    const lineas = todas.map(f => {
      const activo = botFeatures.includes(f) ? settings[f] : chat[f]
      return ` _${mostrar(f)}_ → ${activo ? '✅' : '❌'}`
    })

    const menu = caja(' ✅ *「 ON / OFF 」* ❌', [
      ' _*Activado:*_ ✅',
      ' _*Desactivado:*_ ❌',
      separador,
      ...lineas
    ])
    return m.reply(`${menu}\n- _Usa *${usedPrefix}on <opción>* o *${usedPrefix}off <opción>* para cambiar el estado._\n- _Algunos solo los puede modificar mi creador._`)
  }

  const feature = featureAliases[type] || type
  const isBot = botFeatures.includes(feature)
  const isChat = chatFeatures.includes(feature)

  if (!isBot && !isChat) {
    const disponibles = caja(' _*Variables disponibles:*_', [...chatFeatures, ...botFeatures].map(f => ` _${mostrar(f)}_`))
    return m.reply(`- _La variable *"${type}"* no existe o no se puede modificar._\n${disponibles}`)
  }

  if (isBot && !m.isOwner) return m.reply(global.messages.owner)

  if (isChat) {
    if (!m.isGroup) return m.reply(global.messages.group)
    if (!(m.isAdmin || m.isOwner)) return m.reply(global.messages.admin)
  }

  const store = isBot ? settings : chat
  if (store[feature] === enable) {
    return m.reply(`_La opción *"${mostrar(feature)}"* ya está ${enable ? 'activada' : 'desactivada'}_.`)
  }

  store[feature] = enable

  let reply = `_Se ${enable ? 'activó' : 'desactivó'} la opción *"${mostrar(feature)}"* ${isBot ? 'para el bot' : 'para este grupo'}._`
  if (enable && ['antilink', 'antispam'].includes(feature) && !m.isBotAdmin) reply += `\n\n⚠️ ${global.messages.botAdmin}`
  if (feature === 'gifs') reply += enable
  ? '\n_Las apuestas volverán a mandarse con animación._'
  : '\n_Las apuestas se mandarán solo con texto._'
  return m.reply(reply)
}

handler.command = /^(on|off|enable|disable)$/i

export default handler