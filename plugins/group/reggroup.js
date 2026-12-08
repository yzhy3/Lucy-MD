
let handler = async (m, { conn }) => {
  try {
    const grupos = await conn.groupFetchAllParticipating()
    const users = global.db.data.users || {}

    const lista = Object.values(grupos)
      .filter(g => g.id && Array.isArray(g.participants))
      .map(g => {
        const registrados = g.participants.filter(p => {
          const jid = conn.decodeJid(p.id || p.jid || '')
          return users[jid]?.registered === true
        })

        return {
          nombre: g.subject || 'Grupo sin nombre',
          total: g.participants.length,
          registrados: registrados.length
        }
      })
      .sort((a, b) => b.registrados - a.registrados)

    const totalGrupos = lista.length
    const totalRegistrados = lista.reduce(
      (sum, g) => sum + g.registrados, 0
    )

    let texto = `╭━━━〔 🌱 SYLPHIETTE 〕━━━╮\n`
    texto += `┃ 📊 REGISTROS POR GRUPO\n`
    texto += `┣━━━━━━━━━━━━━━━━━━\n`

    lista.forEach((g, i) => {
      texto += `┃\n`
      texto += `┃ ${i + 1}. ${g.nombre}\n`
      texto += `┃ 👥 Miembros: ${g.total}\n`
      texto += `┃ ✅ Registrados: ${g.registrados}\n`
    })

    texto += `┃\n┣━━━━━━━━━━━━━━━━━━\n`
    texto += `┃ 🏘️ Grupos: ${totalGrupos}\n`
    texto += `┃ 📝 Registros: ${totalRegistrados}\n`
    texto += `╰━━━━━━━━━━━━━━━━━━╯`

    await m.reply(texto)
  } catch (e) {
    console.error(e)
    await m.reply('❌ No se pudieron obtener los registros de los grupos.')
  }
}

handler.command = ['reggrupos', 'usuariosgrupos']
handler.owner = true

export default handler
