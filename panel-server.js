/**
 * Torre de Control — Panel Web para Marin-MD
 * ES Modules | Express only
 */

import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import os from 'os'
import crypto from 'crypto'
import { saveDatabase } from './lib/database.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const PANEL_PASSWORD = process.env.PANEL_PASSWORD || 'marin2026'
const PORT = process.env.PORT || process.env.SERVER_PORT || 3000

const validTokens = new Set()

function generateToken() {
  return crypto.randomBytes(32).toString('hex')
}

function authMiddleware(req, res, next) {
  if (req.path === '/api/login') return next()
  
  const token =
    req.headers['x-panel-token'] ||
    req.headers.authorization?.replace('Bearer ', '') ||
    req.query.token
  
  if (!token || !validTokens.has(token)) {
    return res.status(401).json({ ok: false, error: 'No autorizado' })
  }
  next()
}

export function startPanel() {
  const app = express()
  app.use(express.json({ limit: '1mb' }))
  app.use(express.static(path.join(__dirname, 'public')))
  app.use('/api', authMiddleware)
  
  // ---------- LOGIN ----------
  app.post('/api/login', (req, res) => {
    const { password } = req.body || {}
    if (password === PANEL_PASSWORD) {
      const token = generateToken()
      validTokens.add(token)
      if (validTokens.size > 20) {
        const first = validTokens.values().next().value
        validTokens.delete(first)
      }
      return res.json({ ok: true, token })
    }
    return res.status(401).json({ ok: false, error: 'Contraseña incorrecta' })
  })
  
  // ---------- STATUS ----------
  app.get('/api/status', (req, res) => {
    try {
      const user = global.client?.user || null
      const mem = process.memoryUsage()
      const chats = global.db?.data?.chats || {}
      const users = global.db?.data?.users || {}
      
      const totalGroups = Object.keys(chats).filter(j => j.endsWith('@g.us')).length
      const totalUsers = Object.keys(users).length
      
      res.json({
        ok: true,
        connected: !!(user && (user.id || user.jid)),
        number: user ? String(user.id || user.jid || '').split(':')[0].split('@')[0] : null,
        name: user?.name || user?.notify || global.botName || 'Marin',
        uptime: process.uptime(),
        ram: {
          usedMB: Math.round(mem.rss / 1024 / 1024),
          heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024),
          heapTotalMB: Math.round(mem.heapTotal / 1024 / 1024)
        },
        groups: totalGroups,
        users: totalUsers,
        platform: os.platform(),
        node: process.version
      })
    } catch (e) {
      res.status(500).json({ ok: false, error: e.message })
    }
  })
  
  // ---------- GROUPS ----------
  app.get('/api/groups', async (req, res) => {
    try {
      let groups = []
      const sock = global.client
      
      if (sock?.groupFetchAllParticipating) {
        try {
          const participating = await sock.groupFetchAllParticipating()
          groups = Object.values(participating || {}).map(g => {
            const chat = global.db?.data?.chats?.[g.id] || {}
            return {
              jid: g.id,
              name: g.subject || g.id,
              participants: g.participants?.length || 0,
              welcome: !!chat.welcome,
              detect: !!chat.detect,
              antilink: !!chat.antilink,
              bot: chat.bot !== false, // default true
              nsfw: !!chat.nsfw,
              antidelete: !!chat.antidelete,
              antispam: !!chat.antispam
            }
          })
        } catch {}
      }
      
      // Fallback a DB
      if (groups.length === 0 && global.db?.data?.chats) {
        groups = Object.entries(global.db.data.chats)
          .filter(([jid]) => jid.endsWith('@g.us'))
          .map(([jid, chat]) => ({
            jid,
            name: chat.name || jid,
            participants: 0,
            welcome: !!chat.welcome,
            detect: !!chat.detect,
            antilink: !!chat.antilink,
            bot: chat.bot !== false,
            nsfw: !!chat.nsfw,
            antidelete: !!chat.antidelete,
            antispam: !!chat.antispam
          }))
      }
      
      groups.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      res.json({ ok: true, groups })
    } catch (e) {
      res.status(500).json({ ok: false, error: e.message })
    }
  })
  
  // ---------- TOGGLE ----------
  app.post('/api/groups/toggle', (req, res) => {
    try {
      const { jid, setting, value } = req.body || {}
      const allowed = ['welcome', 'detect', 'antilink', 'bot', 'nsfw', 'antidelete', 'antispam']
      
      if (!jid || !allowed.includes(setting)) {
        return res.status(400).json({ ok: false, error: 'Parámetros inválidos' })
      }
      
      if (!global.db?.data?.chats) {
        return res.status(500).json({ ok: false, error: 'Base de datos no lista' })
      }
      
      if (!global.db.data.chats[jid]) {
        global.db.data.chats[jid] = {}
      }
      
      global.db.data.chats[jid][setting] = !!value
      saveDatabase()
      
      res.json({ ok: true, jid, setting, value: !!value })
    } catch (e) {
      res.status(500).json({ ok: false, error: e.message })
    }
  })
  
  // ---------- SEND MESSAGE ----------
  app.post('/api/send-message', async (req, res) => {
    try {
      const { jid, text } = req.body || {}
      if (!jid || !text?.trim()) {
        return res.status(400).json({ ok: false, error: 'jid y text son obligatorios' })
      }
      
      const sock = global.client
      if (!sock?.sendMessage) {
        return res.status(503).json({ ok: false, error: 'Bot no conectado' })
      }
      
      await sock.sendMessage(jid, { text: text.trim() })
      res.json({ ok: true, message: 'Mensaje enviado' })
    } catch (e) {
      res.status(500).json({ ok: false, error: e.message })
    }
  })
  
  // ---------- RESTART ----------
  app.post('/api/restart', (req, res) => {
    res.json({ ok: true, message: 'Reiniciando bot...' })
    setTimeout(() => process.exit(0), 800)
  })
  
  // SPA fallback
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'))
  })
  
  app.listen(PORT, () => {
    console.log(`[Torre de Control] Panel activo → http://localhost:${PORT}`)
    console.log(`[Torre de Control] Password: ${PANEL_PASSWORD === 'marin2026' ? 'marin2026 (default)' : '(desde PANEL_PASSWORD)'}`)
  })
  
  return app
}

export default startPanel