import { getTarget, nombreDe, rand, pick } from '../../lib/simple.js'

const esperar = ms => new Promise(r => setTimeout(r, ms))

const paises = {
  '57': { nombre: 'Colombia', bandera: '🇨🇴', ciudades: ['Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Cartagena', 'Bucaramanga', 'Pereira', 'Montería', 'Santa Marta', 'Cúcuta'], operadores: ['Claro', 'Movistar', 'Tigo', 'WOM'], zona: [1.5, 11, -77, -72] },
  '52': { nombre: 'México', bandera: '🇲🇽', ciudades: ['Ciudad de México', 'Guadalajara', 'Monterrey', 'Puebla', 'Tijuana', 'Cancún', 'Mérida', 'León'], operadores: ['Telcel', 'AT&T', 'Movistar'], zona: [17, 30, -110, -88] },
  '54': { nombre: 'Argentina', bandera: '🇦🇷', ciudades: ['Buenos Aires', 'Córdoba', 'Rosario', 'Mendoza', 'La Plata', 'Mar del Plata'], operadores: ['Personal', 'Claro', 'Movistar'], zona: [-45, -24, -70, -58] },
  '56': { nombre: 'Chile', bandera: '🇨🇱', ciudades: ['Santiago', 'Valparaíso', 'Concepción', 'Antofagasta', 'Temuco'], operadores: ['Entel', 'Movistar', 'Claro', 'WOM'], zona: [-41, -19, -73, -69] },
  '51': { nombre: 'Perú', bandera: '🇵🇪', ciudades: ['Lima', 'Arequipa', 'Trujillo', 'Cusco', 'Piura', 'Chiclayo'], operadores: ['Claro', 'Movistar', 'Entel', 'Bitel'], zona: [-16, -4, -80, -70] },
  '58': { nombre: 'Venezuela', bandera: '🇻🇪', ciudades: ['Caracas', 'Maracaibo', 'Valencia', 'Barquisimeto', 'Maracay'], operadores: ['Movistar', 'Digitel', 'Movilnet'], zona: [1, 11, -72, -61] },
  '593': { nombre: 'Ecuador', bandera: '🇪🇨', ciudades: ['Quito', 'Guayaquil', 'Cuenca', 'Ambato', 'Manta'], operadores: ['Claro', 'Movistar', 'CNT'], zona: [-4, 1, -80, -76] },
  '591': { nombre: 'Bolivia', bandera: '🇧🇴', ciudades: ['La Paz', 'Santa Cruz', 'Cochabamba', 'Sucre', 'El Alto'], operadores: ['Entel', 'Tigo', 'Viva'], zona: [-22, -10, -69, -58] },
  '595': { nombre: 'Paraguay', bandera: '🇵🇾', ciudades: ['Asunción', 'Ciudad del Este', 'Encarnación', 'Luque'], operadores: ['Tigo', 'Personal', 'Claro'], zona: [-27, -20, -62, -55] },
  '598': { nombre: 'Uruguay', bandera: '🇺🇾', ciudades: ['Montevideo', 'Salto', 'Paysandú', 'Punta del Este'], operadores: ['Antel', 'Movistar', 'Claro'], zona: [-35, -30, -58, -53] },
  '507': { nombre: 'Panamá', bandera: '🇵🇦', ciudades: ['Ciudad de Panamá', 'Colón', 'David', 'Santiago'], operadores: ['+Móvil', 'Tigo', 'Digicel'], zona: [7.5, 9.5, -82, -78] },
  '506': { nombre: 'Costa Rica', bandera: '🇨🇷', ciudades: ['San José', 'Alajuela', 'Cartago', 'Heredia', 'Limón'], operadores: ['Kölbi', 'Claro', 'Liberty'], zona: [8.5, 11, -85, -83] },
  '505': { nombre: 'Nicaragua', bandera: '🇳🇮', ciudades: ['Managua', 'León', 'Granada', 'Masaya'], operadores: ['Claro', 'Tigo'], zona: [11, 14.5, -87, -84] },
  '504': { nombre: 'Honduras', bandera: '🇭🇳', ciudades: ['Tegucigalpa', 'San Pedro Sula', 'La Ceiba', 'Choluteca'], operadores: ['Tigo', 'Claro'], zona: [13.5, 16, -89, -84] },
  '503': { nombre: 'El Salvador', bandera: '🇸🇻', ciudades: ['San Salvador', 'Santa Ana', 'San Miguel', 'Soyapango'], operadores: ['Tigo', 'Claro', 'Digicel'], zona: [13.2, 14.3, -90, -88] },
  '502': { nombre: 'Guatemala', bandera: '🇬🇹', ciudades: ['Ciudad de Guatemala', 'Quetzaltenango', 'Escuintla', 'Antigua'], operadores: ['Tigo', 'Claro'], zona: [14, 17.5, -92, -89] },
  '53': { nombre: 'Cuba', bandera: '🇨🇺', ciudades: ['La Habana', 'Santiago de Cuba', 'Camagüey', 'Holguín'], operadores: ['Cubacel'], zona: [20, 23, -84, -75] },
  '1809': { nombre: 'República Dominicana', bandera: '🇩🇴', ciudades: ['Santo Domingo', 'Santiago', 'La Romana', 'Punta Cana'], operadores: ['Claro', 'Altice', 'Viva'], zona: [18, 19.8, -71.5, -68.5] },
  '1829': { nombre: 'República Dominicana', bandera: '🇩🇴', ciudades: ['Santo Domingo', 'Santiago', 'La Romana', 'Punta Cana'], operadores: ['Claro', 'Altice', 'Viva'], zona: [18, 19.8, -71.5, -68.5] },
  '1849': { nombre: 'República Dominicana', bandera: '🇩🇴', ciudades: ['Santo Domingo', 'Santiago', 'La Romana', 'Punta Cana'], operadores: ['Claro', 'Altice', 'Viva'], zona: [18, 19.8, -71.5, -68.5] },
  '1': { nombre: 'Estados Unidos', bandera: '🇺🇸', ciudades: ['Miami', 'Nueva York', 'Los Ángeles', 'Houston', 'Orlando', 'Chicago'], operadores: ['Verizon', 'T-Mobile', 'AT&T'], zona: [26, 45, -120, -75] },
  '34': { nombre: 'España', bandera: '🇪🇸', ciudades: ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Málaga', 'Bilbao'], operadores: ['Movistar', 'Vodafone', 'Orange'], zona: [37, 43, -8, 2] },
  '55': { nombre: 'Brasil', bandera: '🇧🇷', ciudades: ['São Paulo', 'Río de Janeiro', 'Brasilia', 'Salvador', 'Fortaleza'], operadores: ['Vivo', 'Claro', 'TIM'], zona: [-30, -3, -55, -38] }
}
const prefijos = Object.keys(paises).sort((a, b) => b.length - a.length)

const telefonos = [
  ['Samsung Galaxy A12', 'Android 13'], ['Samsung Galaxy S21', 'Android 14'], ['Xiaomi Redmi Note 11', 'Android 13'],
  ['Xiaomi Redmi 9A', 'Android 11'], ['Motorola Moto G32', 'Android 13'], ['Huawei Y9 2019', 'Android 10'],
  ['Tecno Spark 10', 'Android 13'], ['iPhone 11', 'iOS 17'], ['iPhone XR', 'iOS 17'], ['iPhone 13', 'iOS 18']
]
const contrasenas = ['contraseña123', 'teamo4ever', '12345678', 'soyelmasguapo', 'qwerty123', 'micontraseña', 'kyoto2026', 'nomeacuerdo']
const busquedas = [
  'cómo ser millonario sin trabajar', 'por qué no me contesta', 'cómo ganar en el jackpot del bot',
  'es normal hablar solo', 'cómo bajar de peso comiendo pizza', 'cómo volverse famoso en tiktok',
  'qué hacer si me dejaron en visto', 'cómo aprender a bailar en 1 día', 'cómo pedir perdón sin pedir perdón'
]
const pasos = [
  ['🔍', 'Buscando a la víctima'], ['📡', 'Rastreando su IP'], ['🛰️', 'Triangulando su ubicación'],
  ['🔓', 'Saltando el firewall'], ['📂', 'Descargando sus datos']
]

const hex = () => rand(0, 255).toString(16).padStart(2, '0').toUpperCase()
const decimal = (min, max) => (Math.random() * (max - min) + min).toFixed(6)

function paisDe(numero) {
  const prefijo = prefijos.find(p => numero.startsWith(p))
  return prefijo ? paises[prefijo] : paises[pick(Object.keys(paises))]
}

let handler = async (m, { conn, text }) => {
  const objetivo = getTarget(m, text) || m.sender
  const jid = m.pn(objetivo)
  const numero = String(jid).split('@')[0].split(':')[0]
  const conNumero = /^\d+$/.test(numero) && String(jid).endsWith('@s.whatsapp.net')
  const nombre = nombreDe(conn, m, objetivo) || (conNumero ? '+' + numero : 'Desconocido')
  const pais = paisDe(conNumero ? numero : '')
  const [telefono, sistema] = pick(telefonos)
  const [latMin, latMax, lonMin, lonMax] = pais.zona
  const mentions = [objetivo]

  const enviado = await conn.sendMessage(m.chat, { text: `_${pasos[0][0]} ${pasos[0][1]} *${nombre}*..._`, mentions }, { quoted: m })
  for (let i = 1; i < pasos.length; i++) {
    await esperar(1100)
    const [emoji, paso] = pasos[i]
    await conn.sendMessage(m.chat, { text: `_${emoji} ${paso}... ${Math.round((i / pasos.length) * 100)}%_`, edit: enviado.key, mentions }).catch(() => {})
  }
  await esperar(1100)

  const ficha = [
    `_Nombre: *${nombre}*_ 👤`,
    `_Número: *${conNumero ? '+' + numero : 'Oculto'}*_ 📱`,
    `_País: *${pais.nombre}*_ ${pais.bandera}`,
    `_Ciudad: *${pick(pais.ciudades)}*_ 🏙️`,
    `_Código postal: *${rand(10000, 99999)}*_ 📮`,
    `_Coordenadas: *${decimal(latMin, latMax)}, ${decimal(lonMin, lonMax)}*_ 📍`,
    `_Operador: *${pick(pais.operadores)}*_ 📶`,
    `_IP: *${rand(11, 223)}.${rand(0, 255)}.${rand(0, 255)}.${rand(1, 254)}*_ 🌐`,
    `_MAC: *${Array.from({ length: 6 }, hex).join(':')}*_ 🔌`,
    `_Dispositivo: *${telefono}*_ 📲`,
    `_Sistema: *${sistema}*_ ⚙️`,
    `_Batería: *${rand(3, 100)}%*_ 🔋`,
    `_Contraseña: *${pick(contrasenas)}*_ 🔑`,
    `_Última búsqueda: *${pick(busquedas)}*_ 🔎`
  ].join('\n')

  const texto = `${ficha}\n\n- _¡*${nombre}* ha sido doxeado!_ 😈`
  await conn.sendMessage(m.chat, { text: texto, edit: enviado.key, mentions })
    .catch(() => conn.sendMessage(m.chat, { text: texto, mentions }, { quoted: m }))
}

handler.command = ['dox', 'doxear', 'doxeo']
handler.group = true

export default handler
