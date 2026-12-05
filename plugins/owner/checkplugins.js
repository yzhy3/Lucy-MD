import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const pluginsPath = path.dirname(fileURLToPath(import.meta.url))

let handler = async (m) => {
  const files = fs.readdirSync(pluginsPath).filter(f => f.endsWith('.js'))
  const report = []

  for (const file of files) {
    try {
      await import(`${pathToFileURL(path.join(pluginsPath, file)).href}?check=${Date.now()}`)
      report.push(`✅ ${file} → Sin errores`)
    } catch (err) {
      report.push(`❌ ${file} → ${err.message}`)
    }
  }

  m.reply(`📋 *Revisión de plugins:*\n\n${report.join('\n')}`)
}

handler.command = /^checkplugins$/i
handler.owner = true

export default handler
