import crypto from 'crypto'
import { economia } from '../../lib/economia.js'
import { initUser } from '../../lib/database.js'
import { caja, profileImage } from '../../lib/helpers/caja.js'

const bono = economia.registro

const generateID = users => {
  let id
  do { id = crypto.randomBytes(6).toString('hex') }
  while (Object.values(users).some(u => u.id === id))
  return id
}

let handler = async (m, { conn, args, command, usedPrefix }) => {
  const user = initUser(m.sender)
  const reply = txt => m.reply(txt)

  switch (command) {
    case 'reg':
    case 'register':
    case 'registrar': {
      if (user.registered)
        return reply('_Ya estás registrado, idiota._')

      const text = args.join(' ').trim()
      if (!text)
        return reply(`_Usa *${usedPrefix}${command} <nombre> <edad>* para registrarte._`)

      const parts = text.split(/\s+/)
      const age = Number(parts.pop())
      const nameRaw = parts.join(' ')

      if (!nameRaw)
        return reply('_El nombre no puede estar vacío._')

      if (nameRaw.length > 10)
        return reply('_El nombre es demasiado largo._')

      if (!Number.isInteger(age) || age < 12 || age > 30)
        return reply('_Ingresa una edad válida (entre 12 y 30)._')

      const firstTime = !user.hasRegisteredBefore

      user.registered = true
      user.name = nameRaw
      user.age = age
      user.id = generateID(global.db.data.users)

      if (firstTime) {
        user.coins += bono.monedas
        user.diamonds += bono.diamantes
        user.hasRegisteredBefore = true
      }

      const datos = caja(' ✅ *「 REGISTRO  」* ✅ ', [
        ` _Nombre: *${nameRaw}*_ 👤`,
        ` _Edad: *${age}*_ ⏳`,
        ` _ID: *${user.id}*_ 🆔`
      ])
      const pie = firstTime
        ? `- _Recompensa: *+${bono.monedas}* monedas_ 🪙\n- _Recompensa: *+${bono.diamantes}* diamantes_ 💎`
        : '- _Ya reclamaste tu recompensa antes._'
      const caption = `${datos}\n${pie}`

      const image = await profileImage(conn, m.sender)

      return conn.sendMessage(
        m.chat,
        image ? { image, caption } : { text: caption },
        { quoted: m }
      )
    }

    case 'id':
    case 'myid': {
      if (!user.registered || !user.id)
        return reply(global.messages.registered)

      return reply(user.id)
    }

    case 'unreg':
    case 'unregister':
    case 'anular': {
      if (!user.registered)
        return reply(global.messages.registered)

      const inputID = args[0]
      if (!inputID)
        return reply(`- _Usa *${usedPrefix}${command} <ID>* para anular tu registro._\n- _Con *${usedPrefix}id* puedes ver tu ID._`)

      if (inputID !== user.id)
        return reply('_ID incorrecto._')

      user.registered = false
      user.name = null
      user.age = null
      user.id = null

      return reply('_Registro anulado, te fuiste del sistema._')
    }
  }
}

handler.command = /^(reg|register|registrar|unreg|unregister|anular|id|myid)$/i
handler.help = ['registrar']
handler.tags = ['eco']

export default handler