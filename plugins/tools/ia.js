import fs from 'fs'
import os from 'os'
import path from 'path'
import crypto from 'crypto'
import { execFile } from 'child_process'
import { promisify } from 'util'

const execFileAsync = promisify(execFile)

async function handler(msg, { sock, args, api }) {
  const text = args.join(' ').trim()
  if (!text) {
    return sock.sendMessage(
      msg.chat,
      { text: '✎ Escriba una *petición* para que *Gemini* le responda.' },
      { quoted: msg },
    )
  }

  const botname = 'test'

  const prompt = `Tu nombre es ${botname} y parece haber sido creada por 7Noonly. Tu versión actual es 1.0, Tú usas el idioma Español. Llamarás a las personas por su nombre, te gusta ser divertida, y te encanta aprender. Lo más importante es que debes ser amigable con la persona con la que estás hablando.`

  const lucyUrl = global?.api?.lucy?.url || api?.lucy?.url
  const lucyKey = global?.api?.lucy?.key || api?.lucy?.key

  if (!lucyUrl || !lucyKey) {
    return sock.sendMessage(
      msg.chat,
      { text: '✎ Falta configurar *global.api.lucy.url* o *global.api.lucy.key*.' },
      { quoted: msg },
    )
  }

  const apiUrl = `${lucyUrl}/api/ai/gemini?apiKey=${encodeURIComponent(lucyKey)}&text=${encodeURIComponent(text)}&promptSystem=${encodeURIComponent(prompt)}`

  try {
    const sentMsg = await sock.sendMessage(
      msg.chat,
      { text: '✎ *Gemini* está procesando tu respuesta...' },
      { quoted: msg },
    )

    const res = await fetch(apiUrl)
    const json = await res.json()
    const replyText = json?.data?.response || json?.result

    if (!json?.status || !replyText) {
      return sock.sendMessage(
        msg.chat,
        { text: '✎ No se pudo obtener una *respuesta* válida' },
        { quoted: msg },
      )
    }

    await sock.sendMessage(
      msg.chat,
      { text: replyText, edit: sentMsg.key },
    )
  } catch (err) {
    console.error(err)
    await sock.sendMessage(
      msg.chat,
      { text: '✎ Ocurrió un *error* al consultar a *Gemini*.' },
      { quoted: msg },
    )
  }
}

handler.command = ['ia', 'ai', 'gemini', 'chatgpt', 'gpt', 'test']

export default handler