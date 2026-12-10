
import { normalizeJid } from '../../lib/helpers/jid.js'

let handler = async (m, { conn }) => {
  try {
    const grupos = await conn.groupFetchAllParticipating()
    const users = global.db.data.users || {}

    const lista = Object.values(grupos)
      .map(g => {
        const participantes = g.participants || []

        const registrados = participantes.filter(p => {
          const posiblesJid = [
            p.phoneNumber,
            p.jid,
            p.id
          ]
            .map(normalizeJid)
            .filter(Boolean)

          return posiblesJid.some(jid =>
            users[jid]?.registered === true
          )
        })

        return {
          nombre: g.subject || 'Grupo sin nombre',
          miembros: participantes.length,
          registrados: registrados.length
        }
      })
      .sort((a, b) => b.registrados - a.registrados)

    if (!lista.length)
      return m.reply('❌ No se encontraron grupos.')

    let texto = `╭━━━〔  Marin Kitagawa 〕━━━╮\n`
    texto += `┃ 📊 REGISTROS POR GRUPO\n`
    texto += `┣━━━━━━━━━━━━━━━━━━\n`

    let totalRegistros = 0
    let totalMiembros = 0

    lista.forEach((g, i) => {
      totalRegistros += g.registrados
      totalMiembros += g.miembros

      texto += `┃\n`
      texto += `┃ ${i + 1}. ${g.nombre}\n`
      texto += `┃ 👥 Miembros: ${g.miembros}\n`
      texto += `┃ ✅ Registrados: ${g.registrados}\n`
    })

    texto += `┃\n┣━━━━━━━━━━━━━━━━━━\n`
    texto += `┃ 🏘️ Total grupos: ${lista.length}\n`
    texto += `┃ 👥 Total miembros: ${totalMiembros}\n`
    texto += `┃ ✅ Total registros: ${totalRegistros}\n`
    texto += `╰━━━━━━━━━━━━━━━━━━╯`

    await m.reply(texto)

  } catch (e) {
    console.error('[REGGRUPOS]', e)
    await m.reply(
      `❌ Error consultando los grupos:\n${e.message}`
    )
  }
}

handler.command = ['reggrupos', 'usuariosgrupos']
handler.owner = true

export default handler
