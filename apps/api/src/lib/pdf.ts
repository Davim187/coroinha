import PDFDocument from 'pdfkit'

/** Azul-cobalto dos azulejos, em tons que continuam legíveis numa impressora em preto e branco. */
export const pdfColors = {
  ink: '#13214A',
  title: '#1F479F',
  muted: '#52628C',
  rule: '#1F479F',
  header: '#E1EAFB',
  zebra: '#F5F8FD',
  line: '#D9E3F3',
}

export function renderPdf(draw: (doc: PDFKit.PDFDocument) => void, options: { layout?: 'portrait' | 'landscape' } = {}) {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, layout: options.layout ?? 'portrait' })
    const chunks: Buffer[] = []
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    draw(doc)
    doc.end()
  })
}

/** AAAA-MM-DD para DD/MM/AAAA. */
export function formatDateBr(value: string) {
  return value.slice(0, 10).split('-').reverse().join('/')
}

export function pdfHeading(doc: PDFKit.PDFDocument, parish: string, title: string) {
  doc.fillColor(pdfColors.ink).font('Times-Bold').fontSize(20).text(parish)
  doc.moveDown(0.15)
  doc.fillColor(pdfColors.title).font('Times-Roman').fontSize(12).text(title)
  doc.moveDown(0.4)
  const left = doc.page.margins.left
  const right = doc.page.width - doc.page.margins.right
  doc.strokeColor(pdfColors.rule).lineWidth(1).moveTo(left, doc.y).lineTo(right, doc.y).stroke()
  doc.moveDown(0.8)
  doc.fillColor(pdfColors.ink).font('Times-Roman')
}

export type PdfColumn = { label: string; align?: 'left' | 'right' }

/**
 * Desenha uma tabela que quebra página sozinha, repetindo o cabeçalho.
 * As larguras seguem o tamanho do conteúdo de cada coluna, com mínimo e máximo.
 */
export function pdfTable(doc: PDFKit.PDFDocument, columns: PdfColumn[], rows: string[][]) {
  const left = doc.page.margins.left
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right
  const bottom = () => doc.page.height - doc.page.margins.bottom
  const pad = 4
  const fontSize = columns.length > 8 ? 8 : 9

  const weights = columns.map((column, index) => {
    const longest = rows.reduce((max, row) => Math.max(max, (row[index] ?? '').length), 0)
    return Math.min(Math.max(longest, column.label.length, 4), 36)
  })
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  const widths = weights.map((weight) => (weight / total) * width)

  const rowHeight = (cells: string[], font: string) => {
    doc.font(font).fontSize(fontSize)
    return Math.max(...cells.map((text, index) => doc.heightOfString(text || ' ', { width: widths[index]! - pad * 2 }))) + pad * 2
  }

  const drawRow = (cells: string[], y: number, font: string, color: string) => {
    doc.font(font).fontSize(fontSize).fillColor(color)
    let x = left
    cells.forEach((text, index) => {
      doc.text(text, x + pad, y + pad, { width: widths[index]! - pad * 2, align: columns[index]?.align ?? 'left', lineBreak: true })
      x += widths[index]!
    })
  }

  const labels = columns.map((column) => column.label)
  const drawHeader = () => {
    const height = rowHeight(labels, 'Helvetica-Bold')
    const y = doc.y
    doc.rect(left, y, width, height).fill(pdfColors.header)
    drawRow(labels, y, 'Helvetica-Bold', pdfColors.ink)
    doc.y = y + height
  }

  drawHeader()
  rows.forEach((row, index) => {
    const height = rowHeight(row, 'Helvetica')
    if (doc.y + height > bottom()) {
      doc.addPage()
      drawHeader()
    }
    const y = doc.y
    if (index % 2 === 1) doc.rect(left, y, width, height).fill(pdfColors.zebra)
    doc.moveTo(left, y + height).lineTo(left + width, y + height).lineWidth(0.5).strokeColor(pdfColors.line).stroke()
    drawRow(row, y, 'Helvetica', pdfColors.ink)
    doc.y = y + height
  })
  doc.x = left
}
