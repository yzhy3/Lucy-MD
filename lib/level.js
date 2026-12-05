import { economia } from './economia.js'

const cfg = economia.nivel

export const rolesByLevel = [
{ level: 1, role: 'Novato' },
{ level: 3, role: 'Aprendiz' },
{ level: 6, role: 'Explorador' },
{ level: 10, role: 'Experto' },
{ level: 15, role: 'Veterano' },
{ level: 20, role: 'Maestro' },
{ level: 30, role: 'Leyenda' }
]

export function getNeedExp(level) {
return cfg.base + cfg.factor * level ** 2
}

export function getRole(level) {
return rolesByLevel.filter(r => level >= r.level).pop()?.role ?? 'Novato'
}

export function addExp(user, amount = 0) {
user.exp += amount
return subirNivel(user)
}

export function subirNivel(user) {
let niveles = 0, monedas = 0, diamantes = 0
while (user.exp >= getNeedExp(user.level)) {
user.exp -= getNeedExp(user.level)
user.level++
niveles++
monedas += cfg.monedasPorNivel * user.level
diamantes += user.level % 5 === 0 ? cfg.diamantesCada5 : cfg.diamantes
}

if (!niveles) return null

user.coins += monedas
user.diamonds += diamantes

const newRole = getRole(user.level)
const roleChanged = user.role !== newRole
user.role = newRole

return {
levelUp: true,
niveles,
monedas,
diamantes,
role: roleChanged ? newRole : null
}
}

export function mensajeNivel(user, lvl) {
const lineas = [
`- _¡Subiste al nivel *${user.level}*!_ 🔥`,
`- _Ganaste *${lvl.monedas}* monedas y *${lvl.diamantes}* diamantes._ 🪙`
]
if (lvl.role) lineas.push(`- _Nuevo rol: *${lvl.role}*_ 🎉`)
return lineas.join('\n')
}
