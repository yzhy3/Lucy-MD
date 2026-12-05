import { getTarget, tag, pendienteDe } from '../../lib/simple.js'
import { parejasDe } from '../../lib/database.js'

const pendingProposals = new Map()
const tiempoPropuesta = 60 * 1000

let handler = async (m, { conn, usedPrefix, command }) => {
  const parejas = parejasDe(m)
  const miPareja = parejas[m.sender]

  if (['pareja', 'proponer'].includes(command)) {
    if (!m.isGroup) return m.reply(global.messages.group)

    if (miPareja) {
      return m.reply(`_Ya tienes pareja, infiel de mierda._ 💔\n_*${tag(miPareja)}* date cuenta._`, { mentions: [miPareja] })
    }

    const target = m.pn(getTarget(m, ''))
    if (!target) return m.reply('_Menciona a un usuario o responde su mensaje para proponerle ser tu pareja._')

    if (target === m.sender) return m.reply('_No puedes hacerte pareja de ti mismo, rarito_ 💀')

    if (parejas[target]) {
      return m.reply(`_Esa persona ya tiene pareja. Te quieren robar la pareja ${tag(parejas[target])}._ 💔`, { mentions: [target, parejas[target]] })
    }

    const existing = [...pendingProposals.values()].find(p =>
      p.chat === m.chat && [p.proposer, p.target].some(j => j === m.sender || j === target)
    )

    if (existing) {
      const proposer = tag(existing.proposer)
      const targetTag = tag(existing.target)
      if (existing.proposer === m.sender) return m.reply(`_Ya tienes una propuesta pendiente para ${targetTag}, aún no ha respondido._`, { mentions: [existing.target] })
      if (existing.target === m.sender) return m.reply(`_Ya tienes una propuesta pendiente de ${proposer}, aún no has respondido._`, { mentions: [existing.proposer] })
      return m.reply(`_Ya hay una propuesta pendiente entre ${proposer} y ${targetTag}._`, { mentions: [existing.proposer, existing.target] })
    }

    const clave = `${m.chat}:${m.sender}`
    pendingProposals.set(clave, { proposer: m.sender, target, chat: m.chat, timestamp: Date.now() })

    const proposer = tag(m.sender)
    const targetTag = tag(target)

    setTimeout(() => {
      if (pendingProposals.get(clave)?.target === target) {
        pendingProposals.delete(clave)
        m.reply(`_La propuesta de ${proposer} a ${targetTag} ha caducado porque no respondió a tiempo._ ⏰`, { mentions: [m.sender, target] })
      }
    }, tiempoPropuesta)

    return m.reply(
      `_*${proposer}* le propuso a ${targetTag} ser su pareja._ 💕\n\n_*${targetTag}*, tienes 1 minuto para aceptar con *${usedPrefix}aceptar* o rechazar con *${usedPrefix}rechazar*._`,
      { mentions: [m.sender, target] }
    )
  }

  if (['aceptar', 'rechazar'].includes(command)) {
    const proposal = [...pendingProposals.values()].find(p => p.target === m.sender && p.chat === m.chat)
    if (!proposal) {
      const pendiente = pendienteDe(m.sender)
      if (pendiente) {
        return command === 'aceptar' ? pendiente.aceptar(conn, m, usedPrefix) : pendiente.rechazar(conn, m, usedPrefix)
      }
      return m.reply('_No tienes ninguna propuesta de pareja pendiente._ 🥺')
    }

    const clave = `${proposal.chat}:${proposal.proposer}`
    pendingProposals.delete(clave)

    if (Date.now() - proposal.timestamp > tiempoPropuesta) {
      return m.reply('_La propuesta de pareja ha caducado._ ⏰')
    }

    const proposer = tag(proposal.proposer)
    const targetTag = tag(m.sender)

    if (command === 'rechazar') {
      return m.reply(`_*${targetTag}* rechazó la propuesta de *${proposer}*._ 💔`, { mentions: [proposal.proposer, m.sender] })
    }

    if (miPareja || parejas[proposal.proposer]) {
      return m.reply('_Uno de los dos ya tiene pareja en este grupo._ 💔')
    }

    parejas[m.sender] = proposal.proposer
    parejas[proposal.proposer] = m.sender

    return m.reply(
      `_¡Felicidades!_ 🎉\n_*${targetTag}* aceptó la propuesta de *${proposer}*. Ahora son pareja._ 💕`,
      { mentions: [proposal.proposer, m.sender] }
    )
  }

  if (['terminar', 'romper'].includes(command)) {
    if (!miPareja) return m.reply('_No tienes a quien terminarle, perdedor._ 😹')

    delete parejas[m.sender]
    if (parejas[miPareja] === m.sender) delete parejas[miPareja]

    return m.reply(`_*${tag(m.sender)}* terminó con *${tag(miPareja)}*._ 💔`, { mentions: [m.sender, miPareja] })
  }

  if (['parejas', 'listaparejas'].includes(command)) {
    const vistos = new Set()
    const lista = []

    for (const [jid, otro] of Object.entries(parejas)) {
      if (vistos.has(jid) || parejas[otro] !== jid) continue
      vistos.add(jid)
      vistos.add(otro)
      lista.push([jid, otro])
    }

    if (!lista.length) return m.reply('_Todavía no hay ninguna pareja en este grupo, puro soltero aquí._ 😹')

    const lineas = lista.map(([a, b], i) => `- _${i + 1}. *${tag(a)}* 💕 *${tag(b)}*_`)
    return m.reply(`_Parejas del grupo 💕 :_\n\n${lineas.join('\n')}`, { mentions: lista.flat() })
  }

  if (miPareja) {
    return m.reply(`_Tu pareja en este grupo es ${tag(miPareja)}._ 💕`, { mentions: [miPareja] })
  }
  return m.reply('_No tienes pareja en este grupo, perdedor._ 😹')
}

handler.command = ['pareja', 'proponer', 'aceptar', 'rechazar', 'terminar', 'romper', 'mipareja', 'parejas', 'listaparejas']

export default handler