import { DOMImplementation, XMLSerializer } from 'xmldom'
import JsBarcode from 'jsbarcode'
import { JSDOM } from 'jsdom'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

const __dirname = dirname(fileURLToPath(import.meta.url))
const src = join(__dirname, '..', '..', 'src')

const _svg = readFileSync(join(src, 'welcome.svg'), 'utf-8')
const defaultAvatarBase64 = `data:image/png;base64,${readFileSync(join(src, 'avatar_contact.png')).toString('base64')}`
const defaultBgBase64 = `data:image/jpeg;base64,${readFileSync(join(src, 'Aesthetic', 'Aesthetic_000.jpeg')).toString('base64')}`

const barcode = (data) => {
  const xmlSerializer = new XMLSerializer()
  const document = new DOMImplementation().createDocument('http://www.w3.org/1999/xhtml', 'html', null)
  const svgNode = document.createElementNS('http://www.w3.org/2000/svg', 'svg')

  JsBarcode(svgNode, data || '0000000000', {
    xmlDocument: document,
  })

  return xmlSerializer.serializeToString(svgNode)
}

const imageSetter = (img, value) => {
  if (img) img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', value)
}

const textSetter = (el, value) => {
  if (el) el.textContent = value
}

const toBase64 = (buffer, mime) => `data:${mime};base64,${buffer.toString('base64')}`

// Conversor usando sharp en lugar de ImageMagick
const toImg = async (svg, format = 'png') => {
  if (!svg) return Buffer.alloc(0)
  try {
    let instance = sharp(Buffer.from(svg))
    if (format === 'jpg' || format === 'jpeg') {
      return await instance.jpeg().toBuffer()
    }
    return await instance.png().toBuffer()
  } catch (err) {
    console.error('❌ Error procesando imagen con sharp:', err)
    return Buffer.alloc(0)
  }
}

const genSVG = async ({
  wid = '',
  pp = defaultAvatarBase64,
  title = '',
  name = '',
  text = '',
  background = defaultBgBase64,
} = {}) => {
  const { document: svg } = new JSDOM(_svg).window
  const cleanWid = wid.replace(/[^0-9]/g, '') || '0000000000'
  const barcodeImg = toBase64(await toImg(barcode(cleanWid), 'png'), 'image/png')

  const elements = [
    ['#_1661899539392 > g:nth-child(6) > image', imageSetter, barcodeImg],
    ['#_1661899539392 > g:nth-child(3) > image', imageSetter, pp],
    ['#_1661899539392 > text.fil1.fnt0', textSetter, text],
    ['#_1661899539392 > text.fil2.fnt1', textSetter, title],
    ['#_1661899539392 > text.fil2.fnt2', textSetter, name],
    ['#_1661899539392 > g:nth-child(2) > image', imageSetter, background],
  ]

  for (const [selector, set, value] of elements) {
    set(svg.querySelector(selector), value)
  }

  return svg.body.innerHTML
}

export async function renderWelcomeCard({
  wid = '',
  pp,
  name = '',
  title = '',
  text = '',
  background,
} = {}, format = 'png') {
  const svgString = await genSVG({
    wid,
    pp: pp || defaultAvatarBase64,
    name,
    title,
    text,
    background: background || defaultBgBase64,
  })
  return await toImg(svgString, format)
}