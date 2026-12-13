import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { Lecture } from '@/lib/types'
import { formatDate, formatDuration } from '@/lib/utils'

function sanitizeForWinAnsi(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2192/g, '->')
    .replace(/\u00b7/g, '·')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const safe = sanitizeForWinAnsi(text)
  const words = safe.split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['']
  const lines: string[] = []
  let current = words[0]
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = words[i]
    }
  }
  lines.push(current)
  return lines
}

function stripMarkdownInline(line: string): string {
  return line
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .replace(/\(STRESSED\)\s*/gi, 'KEY POINT: ')
    .trim()
}

export async function generateLecturePdf(lecture: Lecture): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.setTitle(sanitizeForWinAnsi(lecture.title))
  pdf.setSubject(sanitizeForWinAnsi(lecture.subject))
  pdf.setCreator('Lecture to Notes')

  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique)

  const pageWidth = 612
  const pageHeight = 792
  const margin = 52
  const contentWidth = pageWidth - margin * 2

  const ink = rgb(0.07, 0.07, 0.08)
  const muted = rgb(0.42, 0.42, 0.46)
  const accent = rgb(0.12, 0.16, 0.35)
  const border = rgb(0.88, 0.87, 0.84)

  let page: PDFPage = pdf.addPage([pageWidth, pageHeight])
  let y = pageHeight - margin

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 24) {
      page = pdf.addPage([pageWidth, pageHeight])
      y = pageHeight - margin
    }
  }

  const drawLines = (
    lines: string[],
    options: { font: PDFFont; size: number; color: ReturnType<typeof rgb>; lineGap: number; indent?: number },
  ) => {
    for (const line of lines) {
      ensureSpace(options.lineGap)
      page.drawText(line, {
        x: margin + (options.indent || 0),
        y,
        size: options.size,
        font: options.font,
        color: options.color,
      })
      y -= options.lineGap
    }
  }

  // Header metadata
  drawLines([sanitizeForWinAnsi(`${lecture.subject || 'General'}  |  ${lecture.language}  |  ${formatDate(lecture.created_at)}  |  ${formatDuration(lecture.duration, true)}`).toUpperCase()], {
    font: bold,
    size: 8.5,
    color: muted,
    lineGap: 14,
  })

  // Title
  const titleLines = wrapText(lecture.title, bold, 21, contentWidth)
  drawLines(titleLines, { font: bold, size: 21, color: accent, lineGap: 26 })
  y -= 4

  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1,
    color: border,
  })
  y -= 20

  // Notes body
  const noteLines = lecture.notes.split('\n')
  for (const rawLine of noteLines) {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      y -= 6
      continue
    }
    if (/^\|[\s:-]+\|$/.test(trimmed) || /^\|(\s*:?-+:?\s*\|)+$/.test(trimmed)) {
      continue
    }
    if (trimmed.startsWith('# ')) {
      const heading = stripMarkdownInline(trimmed.slice(2))
      if (heading.toLowerCase() === lecture.title.trim().toLowerCase()) continue
      y -= 6
      drawLines(wrapText(heading, bold, 15, contentWidth), { font: bold, size: 15, color: ink, lineGap: 20 })
      continue
    }
    if (trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
      const level2 = trimmed.startsWith('## ')
      const heading = stripMarkdownInline(trimmed.replace(/^#+\s*/, ''))
      y -= 8
      drawLines(wrapText(heading, bold, level2 ? 13 : 11.5, contentWidth), {
        font: bold,
        size: level2 ? 13 : 11.5,
        color: accent,
        lineGap: 18,
      })
      continue
    }
    if (trimmed.startsWith('> ')) {
      const quote = stripMarkdownInline(trimmed.slice(2))
      y -= 2
      drawLines(wrapText(quote, italic, 10.5, contentWidth - 16), {
        font: italic,
        size: 10.5,
        color: accent,
        lineGap: 15,
        indent: 12,
      })
      y -= 4
      continue
    }
    if (trimmed.startsWith('|')) {
      const row = trimmed
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => stripMarkdownInline(c))
        .join('   |   ')
      drawLines(wrapText(row, regular, 9.5, contentWidth - 8), {
        font: regular,
        size: 9.5,
        color: ink,
        lineGap: 13.5,
        indent: 6,
      })
      continue
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const bullet = `• ${stripMarkdownInline(trimmed.slice(2))}`
      drawLines(wrapText(bullet, regular, 10.5, contentWidth - 12), {
        font: regular,
        size: 10.5,
        color: ink,
        lineGap: 15,
        indent: 10,
      })
      continue
    }
    drawLines(wrapText(stripMarkdownInline(trimmed), regular, 10.5, contentWidth), {
      font: regular,
      size: 10.5,
      color: ink,
      lineGap: 15,
    })
  }

  // Practice Questions Section
  if (lecture.questions.length > 0) {
    y -= 14
    ensureSpace(40)
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 1,
      color: border,
    })
    y -= 20
    drawLines([`Practice Questions (${lecture.questions.length})`], {
      font: bold,
      size: 14,
      color: accent,
      lineGap: 20,
    })

    lecture.questions.forEach((item, index) => {
      y -= 4
      const qLines = wrapText(`${index + 1}. [${item.type.toUpperCase()} · ${item.source_time} min] ${item.question}`, bold, 10.5, contentWidth)
      drawLines(qLines, { font: bold, size: 10.5, color: ink, lineGap: 14.5 })
      const aLines = wrapText(`Answer: ${item.answer}`, regular, 10, contentWidth - 12)
      drawLines(aLines, { font: regular, size: 10, color: muted, lineGap: 14, indent: 12 })
    })
  }

  // Footer page numbers
  const pages = pdf.getPages()
  pages.forEach((p, idx) => {
    p.drawText(`Lecture to Notes  ·  Page ${idx + 1} of ${pages.length}`, {
      x: margin,
      y: 26,
      size: 8.5,
      font: regular,
      color: muted,
    })
  })

  return pdf.save()
}
