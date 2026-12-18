import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { pdfTextItemsToLines, type PdfTextChunk } from './resumeParserCore'

export { parseResumeTextToProfile, pdfTextItemsToLines } from './resumeParserCore'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

export async function extractTextFromFile(file: File): Promise<string> {
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    return await file.text()
  }
  if (!lower.endsWith('.pdf')) {
    throw new Error('Please upload a .pdf, .txt, or .md resume (or paste resume text).')
  }

  const buffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise
  const pages: string[] = []

  for (let i = 1; i <= pdf.numPages; i += 1) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    const chunks: PdfTextChunk[] = content.items.flatMap((item) => {
      if (!('str' in item)) return []
      return [
        {
          str: String(item.str),
          hasEOL: 'hasEOL' in item ? Boolean(item.hasEOL) : false,
          transform:
            'transform' in item && Array.isArray(item.transform)
              ? (item.transform as number[])
              : undefined,
        },
      ]
    })
    const lines = pdfTextItemsToLines(chunks)
    if (lines.length > 0) {
      pages.push(lines.join('\n'))
    }
  }

  const combined = pages.join('\n').trim()
  if (!combined) {
    throw new Error(
      'No selectable text found in this PDF (it may be a scanned image). Copy-paste your resume text instead.'
    )
  }
  return combined
}
