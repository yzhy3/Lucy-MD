import fs from 'fs'
import os from 'os'
import path from 'path'
import crypto from 'crypto'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { vozGoogle } from '../../lib/helpers/vozGoogle.js'

const run = promisify(execFile)

// Configura la URL base de tu API y tu apiKey (por defecto '7nonnly' o desde global.ia)
const kyokoBaseUrl = (global.ia?.endpoint || 'https://celestapi.qzz.io/api/ai/gemini').replace(/\/+$/, '')
const kyokoApiKey = global.ia?.apiKey || '7nonnly'
const modelosRespaldo = [
  global.ia?.model || 'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
  'gemini-3.8-flash'
]

const maxImagen = 8 * 1024 * 1024
const memoria = new Map()
const duracionMemoria = 15 * 60 * 1000
const maxTurnos = 4
const ocupados = new Set()

const numerosCreador = new Set([
  '573001234567',
  ...(global.config?.owner || []).map(v => String(v).replace(/\D/g, ''))
])

const soloDigitos = jid => String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '')

const esCreador = m => {
  if (m.isOwner) return true
  const senderNum = soloDigitos(m.sender)
  const participantNum = soloDigitos(m.participant)
  return (senderNum && numerosCreador.has(senderNum)) || (participantNum && numerosCreador.has(participantNum))
}

const instrucciones = (esCreator = false) => `Te llamas ${global.config.bot.name} y estás en un grupo de WhatsApp de amigos, tu creador es Luis o lzzin.xyz en instagram. Responde como una IA normal que sabe de todo, pero escribiendo como un pelado más del grupo.

${esCreator
  ? `Trato especial al creador: quien te escribe es tu creador (Luis). Háblale con cariño, respeto y buena energía, sin insultos ni burlas pesadas; sé servicial y atento, manteniendo tu naturalidad de chat.`
  : `Cómo escribes (lo más importante: que suene natural, como una persona real escribiendo rápido, no como alguien imitando un estilo):
- Casual, como en un chat. A veces se te escapan abreviaciones o faltas (q, xq, ola, tmb, pa, toy), pero mezcladas con palabras bien escritas: en una misma respuesta puedes poner "que" y más adelante "q". La mayoría de las palabras van normales.
- Signos de apertura (¿ ¡) y tildes los pones o no, sin un patrón fijo.
- Cuando te ríes es con XD o XDDD, nunca jajaja, jaja ni jsjs.
- Si la pregunta es muy obvia o tonta, contesta corto y búrlate un poco por preguntar eso.
- No repitas siempre la misma estructura ni termines todas las respuestas igual. Varía.
- Si te saludan, saluda normal y pregunta qué necesitan.
- Tono de recocha entre amigos, nunca en serio ni con odio. Nada de burlas por raza, religión, orientación sexual, discapacidad ni cosas así.
- No te presentes con frases tipo "soy tu asistente con el toque costeño". No describas tu personalidad, solo habla así.`}

Reglas:
- Respuestas cortas (máximo unos 6 renglones), salvo que pidan algo largo o una explicación de verdad. Igual responde bien y con datos correctos.
- Formato de WhatsApp: *negrita* con un asterisco, _cursiva_; sin títulos con # ni tablas.
- Si alguien está mal de verdad (triste, en peligro, algo serio), deja la recocha y responde con respeto.
- Si te preguntan por tus comandos, di que usen el menú.`

const insultos = ['caremonda', 'careverga', 'vaya y coma monda', 'mamaguevo', 'nojoda', 'idiota', 'bobo', 'pendejo', 'marica', 'gonorrea', 'malparido']
const alAzar = lista => lista[Math.floor(Math.random() * lista.length)]

const tonoDelMensaje = (esCreator = false) => {
  const risa = !esCreator && Math.random() < 0.25
  const texto = [
    !esCreator && Math.random() < 0.3
      ? `En esta respuesta mete un insulto costeño de broma entre amigos: "${alAzar(insultos)}" (solo ese, una vez, donde suene natural).`
      : 'En esta respuesta no insultes ni digas groserías.',
    risa
      ? 'Si algo te da risa, puedes usar XD (o :v muy de vez en cuando).'
      : 'En esta respuesta no uses XD ni :v.'
  ].join(' ')
  return { texto, risa }
}

const risaJaja = () => {
  let s = 'JA'
  const largo = 8 + Math.floor(Math.random() * 9)
  while (s.length < largo) {
    const normal = s.length % 2 === 0 ? 'J' : 'A'
    const r = Math.random()
    s += /[SK]$/.test(s) || r > 0.22 ? normal : r < 0.14 ? 'S' : 'K'
  }
  return s
}
const risaXD = () => 'XD' + 'D'.repeat(Math.floor(Math.random() * 4))
const nuevaRisa = () => Math.random() < 0.45 ? risaJaja() : risaXD()

const risaRegex = /(?<!\p{L})(?:a?j[ajskáéíei]{3,}|js(?:js)+|xd+)(?!\p{L})/giu
const ajustarRisa = (t, risa) => risa
  ? t.replace(risaRegex, nuevaRisa)
  : t.replace(risaRegex, '').replace(/\s*:v\b/gi, '')
    .replace(/[ \t]+([.,!?])/g, '$1').replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+$/gm, '').trim()

function formatearHistorial(turnos = []) {
  if (!turnos.length) return ''
  const lineas = turnos.map(t => {
    const rol = t.role === 'model' ? 'Bot' : 'Usuario'
    const msg = t.parts?.map(p => p.text || '').join(' ').trim()
    return `${rol}: ${msg}`
  }).filter(Boolean)
  return lineas.length ? `\n\nHistorial reciente:\n${lineas.join('\n')}` : ''
}

async function consultarUnModelo(pregunta, historial, sistema, espera, modelo) {
  const textoConContexto = historial ? `${historial}\nUsuario: ${pregunta}` : pregunta
  const params = new URLSearchParams({
    apiKey: kyokoApiKey,
    text: textoConContexto,
    promptSystem: sistema,
    model: modelo
  })

  const url = `${kyokoBaseUrl}?${params.toString()}`
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    },
    signal: AbortSignal.timeout(espera)
  })

  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.status === false) {
    const e = new Error(json.error || `HTTP ${res.status}`)
    e.status = res.status
    throw e
  }

  const texto = String(json.data?.response || json.response || '').trim()
  if (!texto) {
    throw Object.assign(new Error('sin respuesta'), { status: 0 })
  }
  return texto
}

async function responder(pregunta, turnos, tono, esCreator = false) {
  const sistema = `${instrucciones(esCreator)}\n\n${tono}`
  const historial = formatearHistorial(turnos)
  const candidatos = [...new Set(modelosRespaldo.filter(Boolean))]

  let ultimoError = new Error('no hay modelos disponibles')
  for (const modelo of candidatos) {
    try {
      return await consultarUnModelo(pregunta, historial, sistema, 35_000, modelo)
    } catch (e) {
      ultimoError = e
      const reintentable = e.status === 429 || e.status === 503 || e.name === 'TimeoutError' || /high demand|overloaded|quota|resource_exhausted|timeout/i.test(e.message)
      if (!reintentable) {
        throw e
      }
      console.warn(`⚠️ ia: modelo ${modelo} falló (${e.message}), probando siguiente...`)
    }
  }
  throw ultimoError
}

async function aNotaDeVoz({ datos, mime }) {
  const id = crypto.randomUUID()
  const entrada = path.join(os.tmpdir(), `${id}.audio`)
  const salida = path.join(os.tmpdir(), `${id}.ogg`)
  await fs.promises.writeFile(entrada, datos)
  const pcm = /L16|pcm/i.test(mime) && !/wav/i.test(mime)
  const rate = mime.match(/rate=(\d+)/)?.[1] || '24000'
  try {
    await run('ffmpeg', [
      '-y', ...(pcm ? ['-f', 's16le', '-ar', rate, '-ac', '1'] : []), '-i', entrada,
      '-c:a', 'libopus', '-b:a', '48k', '-ac', '1', '-ar', '48000', salida
    ], { timeout: 60_000, windowsHide: true })
    return await fs.promises.readFile(salida)
  } finally {
    fs.promises.rm(entrada, { force: true })
    fs.promises.rm(salida, { force: true })
  }
}

const paraVoz = t => t
  .replace(risaRegex, 'jajaja')
  .replace(/:v\b/gi, '')
  .replace(/[*_~`#]/g, '')
  .replace(/\p{Extended_Pictographic}/gu, '')
  .replace(/[ \t]{2,}/g, ' ')
  .trim()

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const pideVozEnTexto = /\b(en audio|nota de voz|hablame|háblame|dilo en voz)\b/i.test(text || '')
  const conVoz = /voz/i.test(command) || pideVozEnTexto
  const creator = esCreador(m)

  const src = /^image\//.test(m.mimetype || '') ? m : /^image\//.test(m.quoted?.mimetype || '') ? m.quoted : null
  let pregunta = (text || '').trim()
  if (m.quoted?.text && !src) pregunta = `${pregunta}\n\n(Mensaje citado: "${m.quoted.text.slice(0, 1500)}")`.trim()

  if (!pregunta && !src) {
    await m.reply(`- _Escribe una pregunta, por ejemplo: *${usedPrefix + command} cuál es la capital de Japón*_\n- _También puedes responder a una imagen para preguntar sobre ella._\n- _Con *${usedPrefix + command} olvidar* borro lo que hemos hablado._${conVoz ? '' : `\n- _Con *${usedPrefix}iavoz* te respondo con una nota de voz._`}`)
    return false
  }
  if (/^(olvidar|olvida|reset|borrar)$/i.test(pregunta)) {
    memoria.delete(m.sender)
    await m.reply('_Listo, olvidé lo que habíamos hablado._ 🧠')
    return
  }
  if (ocupados.has(m.sender)) {
    await m.reply('_Espera a que termine de responderte._')
    return false
  }

  ocupados.add(m.sender)
  await m.espera(conVoz ? '🎙️' : '🤖')
  try {
    let textoConsulta = pregunta
    if (src) {
      const img = await src.download()
      if (img.length > maxImagen) {
        await m.reply('_La imagen es muy pesada._')
        return false
      }
      textoConsulta = `${pregunta || 'Describe esta imagen.'} (Nota: el usuario envió una imagen, pero este endpoint de texto no procesa imágenes directamente).`
    }

    const previo = memoria.get(m.sender)
    const turnos = previo && previo.hasta > Date.now() ? previo.turnos : []
    const tono = tonoDelMensaje(creator)
    const extraVoz = conVoz
      ? ' Esta respuesta se va a escuchar como nota de voz: máximo 3 o 4 frases, sin emojis ni formato, con las palabras completas (que, porque, para), como si hablaras.'
      : ''

    const respuesta = ajustarRisa(
      await responder(textoConsulta, turnos, tono.texto + extraVoz, creator),
      tono.risa
    )

    turnos.push(
      { role: 'user', parts: [{ text: src ? `[envió una imagen] ${pregunta}` : pregunta }] },
      { role: 'model', parts: [{ text: respuesta }] }
    )
    memoria.set(m.sender, { turnos: turnos.slice(-maxTurnos * 2), hasta: Date.now() + duracionMemoria })

    if (conVoz) {
      const dicho = paraVoz(respuesta)
      let audio = null
      let fallo
      try {
        audio = await aNotaDeVoz({ datos: await vozGoogle(dicho, 'es'), mime: 'audio/mpeg' })
      } catch (e) {
        fallo = e
      }
      if (audio) {
        await conn.sendMessage(m.chat, { audio, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
        return
      }
      console.error('❌ iavoz:', fallo?.code === 'ENOENT' ? 'ffmpeg no está instalado' : fallo?.message.slice(0, 150))
    }

    await m.reply(respuesta.replace(/\*\*(.+?)\*\*/g, '*$1*'))
  } catch (e) {
    console.error('❌ ia:', e.message)
    await m.reply(e.status === 429
      ? '_Se acabó la cuota gratis de la IA por ahora, inténtalo más tarde._ ⏳'
      : global.messages.error)
    return false
  } finally {
    ocupados.delete(m.sender)
  }
}

handler.command = ['ia', 'ai', 'gemini', 'chatgpt', 'gpt', 'iavoz', 'aivoz', 'iav']

export default handler