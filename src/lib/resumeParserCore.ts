import type { ResumeProfile } from '../types'

export interface PdfTextChunk {
  str: string
  hasEOL?: boolean
  transform?: number[]
}

const KNOWN_TECH: Array<{ label: string; patterns: RegExp[] }> = [
  { label: 'JavaScript', patterns: [/\bjavascript\b/i, /(^|[^a-z0-9.])js\b/i] },
  { label: 'TypeScript', patterns: [/\btypescript\b/i] },
  { label: 'React', patterns: [/\breact(?:\.js|js)?\b/i] },
  { label: 'Next.js', patterns: [/\bnext\.?js\b/i] },
  { label: 'Vue', patterns: [/\bvue(?:\.js|js)?\b/i] },
  { label: 'Angular', patterns: [/\bangular\b/i] },
  { label: 'Node.js', patterns: [/\bnode(?:\.js|js)\b/i] },
  { label: 'Express', patterns: [/\bexpress(?:\.js|js)?\b/i] },
  { label: 'Python', patterns: [/\bpython\b/i] },
  { label: 'Django', patterns: [/\bdjango\b/i] },
  { label: 'FastAPI', patterns: [/\bfastapi\b/i] },
  { label: 'Java', patterns: [/\bjava\b(?!script)/i] },
  { label: 'Kotlin', patterns: [/\bkotlin\b/i] },
  { label: 'C++', patterns: [/(^|[^a-z0-9])c\+\+($|[^a-z0-9])/i] },
  { label: 'C#', patterns: [/(^|[^a-z0-9])c#($|[^a-z0-9])/i] },
  { label: 'Go', patterns: [/\bgolang\b/i, /\bGo\b/] },
  { label: 'SQL', patterns: [/\bsql\b/i] },
  { label: 'SQLite', patterns: [/\bsqlite\b/i] },
  { label: 'PostgreSQL', patterns: [/\bpostgresql\b/i, /\bpostgres\b/i] },
  { label: 'MongoDB', patterns: [/\bmongodb\b/i] },
  { label: 'Redis', patterns: [/\bredis\b/i] },
  { label: 'Tailwind CSS', patterns: [/\btailwind(?:\s*css)?\b/i] },
  { label: 'HTML', patterns: [/\bhtml5?\b/i] },
  { label: 'CSS', patterns: [/\bcss3?\b/i] },
  { label: 'Git', patterns: [/\bgit\b(?!hub)/i] },
  { label: 'Docker', patterns: [/\bdocker\b/i] },
  { label: 'Kubernetes', patterns: [/\bkubernetes\b/i, /\bk8s\b/i] },
  { label: 'AWS', patterns: [/\baws\b/i] },
  { label: 'REST API', patterns: [/\brest(?:ful)?\s*apis?\b/i] },
  { label: 'GraphQL', patterns: [/\bgraphql\b/i] },
  { label: 'Electron', patterns: [/\belectron\b/i] },
  { label: 'Android', patterns: [/\bandroid\b/i] },
  { label: 'WebView', patterns: [/\bwebview\b/i] },
  { label: 'Linux', patterns: [/\blinux\b/i] },
  { label: 'Redux', patterns: [/\bredux\b/i] },
  { label: 'Zustand', patterns: [/\bzustand\b/i] },
  { label: 'Vite', patterns: [/\bvite\b/i] },
  { label: 'Firebase', patterns: [/\bfirebase\b/i] },
  { label: 'CI/CD', patterns: [/\bci\/cd\b/i] },
  { label: 'GitHub Actions', patterns: [/\bgithub actions\b/i] },
]

/**
 * Reconstruct natural reading lines from PDF text items using vertical Y coordinates and hasEOL.
 */
export function pdfTextItemsToLines(items: PdfTextChunk[]): string[] {
  const lines: string[] = []
  let currentParts: string[] = []
  let lastY: number | null = null

  const flush = () => {
    const joined = currentParts.join(' ').replace(/\s+/g, ' ').trim()
    if (joined) {
      const splitBullets = joined.split(/\s+(?=[•▪➢➤●]\s+)/)
      for (const segment of splitBullets) {
        const clean = segment.trim()
        if (clean) lines.push(clean)
      }
    }
    currentParts = []
  }

  for (const item of items) {
    const text = (item.str ?? '').trim()
    const y = Array.isArray(item.transform) && item.transform.length >= 6 ? item.transform[5] : null

    if (y !== null && lastY !== null && Math.abs(y - lastY) > 3.5) {
      flush()
    }

    if (text) {
      currentParts.push(text)
    }

    if (y !== null) {
      lastY = y
    }

    if (item.hasEOL) {
      flush()
      lastY = null
    }
  }

  flush()
  return lines
}

export function parseResumeTextToProfile(rawText: string): ResumeProfile {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  const emailMatch = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.exec(rawText)
  const phoneMatch = /(\+?\d[\d\s\-()]{8,16}\d)/.exec(rawText)
  const linkMatches =
    rawText.match(/https?:\/\/[^\s,|)]+|(?:github\.com|linkedin\.com)\/[^\s,|)]+/gi) ?? []

  const firstLine = lines[0] ?? ''
  const fullName =
    firstLine &&
    firstLine.length <= 50 &&
    !firstLine.includes('@') &&
    !firstLine.includes('http') &&
    !/^(summary|experience|skills|education|projects)\b/i.test(firstLine)
      ? firstLine
      : ''

  const secondLine = lines[1] ?? ''
  const headline =
    secondLine &&
    secondLine.length <= 80 &&
    !secondLine.includes('@') &&
    !secondLine.includes('http') &&
    !/^(summary|experience|skills|education|projects)\b/i.test(secondLine)
      ? secondLine
      : ''

  const bulletCandidates = lines
    .filter(
      (l) =>
        /^[-•*▪➢➤●]/.test(l) ||
        (l.length >= 35 &&
          l.length <= 260 &&
          /\s/.test(l) &&
          !l.includes('@') &&
          !l.startsWith('http') &&
          !/^(summary|skills|education|experience|projects)$/i.test(l)),
    )
    .map((l) => l.replace(/^[-•*▪➢➤●]\s*/, '').trim())
    .slice(0, 10)

  const detectedSkills = KNOWN_TECH.filter((entry) =>
    entry.patterns.some((pattern) => pattern.test(rawText)),
  ).map((entry) => entry.label)

  const eduLine =
    lines.find((l) =>
      /\b(b\.?tech|b\.?e\.?|bachelor|master|m\.?tech|mca|bca|b\.?sc|m\.?sc|university|college|institute|cgpa|gpa)\b/i.test(
        l,
      ),
    ) ?? ''

  const summaryCandidate =
    lines.find(
      (l) =>
        l.length >= 55 &&
        !l.includes('@') &&
        !l.startsWith('http') &&
        !/^[-•*▪➢➤●]/.test(l) &&
        l !== fullName &&
        l !== headline &&
        l !== eduLine,
    ) ?? ''

  return {
    fullName,
    headline,
    email: emailMatch?.[0] ?? '',
    phone: phoneMatch?.[0] ?? '',
    location: '',
    links: Array.from(new Set(linkMatches)).slice(0, 3).join(' | '),
    summary: summaryCandidate,
    skills: detectedSkills,
    bullets: bulletCandidates,
    education: eduLine,
  }
}
