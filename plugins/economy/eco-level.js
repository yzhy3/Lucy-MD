import { getTarget, tag } from '../../lib/simple.js'
import { cuentaDe } from '../../lib/database.js'
import { getNeedExp } from '../../lib/level.js'
import { caja } from '../../lib/helpers/caja.js'

let handler = async (m, { text }) => {
  const targetJid = m.pn(getTarget(m, text)) || m.sender
  const data = cuentaDe(targetJid)

  if (!data?.registered) {
    return m.reply(`_*${tag(targetJid)}* no está registrado, no se puede mostrar su nivel._`, { mentions: [targetJid] })
  }

  const { level, role, exp } = data
  const necesaria = getNeedExp(level)
  const falta = necesaria - exp

  const porcentaje = Math.min(100, Math.floor((exp / necesaria) * 100))
  const llenos = Math.floor(porcentaje / 10)
  const barra = '█'.repeat(llenos) + '░'.repeat(10 - llenos)

  const propio = targetJid === m.sender
  const pie = propio
    ? `- _Te falta *${falta}* XP para el nivel *${level + 1}*._ ⚡`
    : `- _A ${tag(targetJid)} le falta *${falta}* XP para el nivel *${level + 1}*._ ⚡`

  const texto = `${caja(' 📊 *「 NIVEL 」* 📊', [
    ` _Nivel: *${level}*_ 👤`,
    ` _Rol: *${role}*_`,
    ` _XP: *${exp} / ${necesaria}*_ ✨`,
    ` _Progreso: ${barra} ${porcentaje}%_`
  ])}\n${pie}`

  return m.reply(texto, { mentions: [targetJid] })
}

handler.command = ['level', 'lvl', 'nivel']
handler.help = ['nivel']
handler.tags = ['eco']
handler.registered = true
handler.exp = 0

export default handler