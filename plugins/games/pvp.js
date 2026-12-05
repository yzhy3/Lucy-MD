import { elegir } from '../../lib/pvp.js'

let handler = async (m, { conn, args, usedPrefix }) => elegir(conn, m, args[0], usedPrefix)

handler.command = ['elegir']
handler.registered = true
handler.allowPrivate = true
handler.exp = 0

export default handler