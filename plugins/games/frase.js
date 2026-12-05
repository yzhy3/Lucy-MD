import { leerDatos, elegirSinRepetir } from '../../lib/simple.js'

let handler = async m => {
  const cita = elegirSinRepetir(`frase:${m.chat}`, leerDatos('frases'))
  if (!cita) return m.reply('_No hay frases guardadas._')
  return m.reply(`_“${cita.frase}”_ 🕯️\n\n_—${cita.autor}_`)
}

handler.command = ['frase', 'frases']

export default handler