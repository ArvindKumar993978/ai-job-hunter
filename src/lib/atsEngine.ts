import type { AtsAuditResult, ResumeProfile, TailoredOutput } from '../types'

interface SkillSpec {
  canonical: string
  aliases: string[]
  caseSensitive?: boolean
}

const CANONICAL_SKILLS: SkillSpec[] = [
  { canonical: 'javascript', aliases: ['javascript', 'js'] },
  { canonical: 'typescript', aliases: ['typescript'] },
  { canonical: 'react', aliases: ['react', 'reactjs', 'react.js'] },
  { canonical: 'next.js', aliases: ['next.js', 'nextjs'] },
  { canonical: 'vue', aliases: ['vue', 'vue.js', 'vuejs'] },
  { canonical: 'angular', aliases: ['angular', 'angularjs'] },
  { canonical: 'node.js', aliases: ['node.js', 'nodejs'] },
  { canonical: 'express', aliases: ['express', 'express.js', 'expressjs'] },
  { canonical: 'python', aliases: ['python'] },
  { canonical: 'django', aliases: ['django'] },
  { canonical: 'flask', aliases: ['flask'] },
  { canonical: 'fastapi', aliases: ['fastapi'] },
  { canonical: 'java', aliases: ['java'] },
  { canonical: 'spring boot', aliases: ['spring boot'] },
  { canonical: 'kotlin', aliases: ['kotlin'] },
  { canonical: 'android', aliases: ['android'] },
  { canonical: 'c++', aliases: ['c++'] },
  { canonical: 'c#', aliases: ['c#'] },
  { canonical: 'golang', aliases: ['golang'] },
  { canonical: 'go', aliases: ['Go'], caseSensitive: true },
  { canonical: 'rust', aliases: ['rust'] },
  { canonical: 'sql', aliases: ['sql'] },
  { canonical: 'sqlite', aliases: ['sqlite'] },
  { canonical: 'postgresql', aliases: ['postgresql', 'postgres'] },
  { canonical: 'mysql', aliases: ['mysql'] },
  { canonical: 'mongodb', aliases: ['mongodb'] },
  { canonical: 'redis', aliases: ['redis'] },
  { canonical: 'html', aliases: ['html', 'html5'] },
  { canonical: 'css', aliases: ['css', 'css3'] },
  { canonical: 'tailwind css', aliases: ['tailwind css', 'tailwindcss', 'tailwind'] },
  { canonical: 'redux', aliases: ['redux'] },
  { canonical: 'zustand', aliases: ['zustand'] },
  { canonical: 'vite', aliases: ['vite'] },
  { canonical: 'webpack', aliases: ['webpack'] },
  { canonical: 'rest api', aliases: ['rest api', 'rest apis', 'restful'] },
  { canonical: 'graphql', aliases: ['graphql'] },
  { canonical: 'websockets', aliases: ['websockets', 'websocket'] },
  { canonical: 'webrtc', aliases: ['webrtc'] },
  { canonical: 'electron', aliases: ['electron'] },
  { canonical: 'docker', aliases: ['docker'] },
  { canonical: 'kubernetes', aliases: ['kubernetes', 'k8s'] },
  { canonical: 'aws', aliases: ['aws'] },
  { canonical: 'gcp', aliases: ['gcp', 'google cloud'] },
  { canonical: 'azure', aliases: ['azure'] },
  { canonical: 'firebase', aliases: ['firebase'] },
  { canonical: 'linux', aliases: ['linux'] },
  { canonical: 'git', aliases: ['git'] },
  { canonical: 'github', aliases: ['github'] },
  { canonical: 'ci/cd', aliases: ['ci/cd', 'ci cd'] },
  { canonical: 'github actions', aliases: ['github actions'] },
  { canonical: 'jest', aliases: ['jest'] },
  { canonical: 'vitest', aliases: ['vitest'] },
  { canonical: 'playwright', aliases: ['playwright'] },
  { canonical: 'cypress', aliases: ['cypress'] },
  { canonical: 'unit testing', aliases: ['unit testing', 'unit tests'] },
  { canonical: 'system design', aliases: ['system design'] },
  { canonical: 'microservices', aliases: ['microservices'] },
  { canonical: 'data structures', aliases: ['data structures'] },
  { canonical: 'algorithms', aliases: ['algorithms'] },
  { canonical: 'oop', aliases: ['oop', 'object oriented'] },
  { canonical: 'agile', aliases: ['agile'] },
  { canonical: 'scrum', aliases: ['scrum'] },
  { canonical: 'figma', aliases: ['figma'] },
  { canonical: 'seo', aliases: ['seo'] },
  { canonical: 'machine learning', aliases: ['machine learning'] },
  { canonical: 'nlp', aliases: ['nlp'] },
  { canonical: 'llm', aliases: ['llm', 'llms'] },
  { canonical: 'prompt engineering', aliases: ['prompt engineering'] },
  { canonical: 'rag', aliases: ['rag'] },
  { canonical: 'langchain', aliases: ['langchain'] },
]

const SKILL_MAP = new Map(CANONICAL_SKILLS.map((spec) => [spec.canonical, spec]))

const STOP_WORDS = new Set([
  'with', 'that', 'this', 'from', 'have', 'will', 'your', 'about', 'into', 'they', 'their',
  'them', 'were', 'been', 'being', 'what', 'when', 'where', 'which', 'while', 'also', 'more',
  'most', 'other', 'some', 'such', 'than', 'then', 'there', 'these', 'those', 'very', 'work',
  'working', 'team', 'experience', 'years', 'year', 'role', 'strong', 'good', 'looking',
  'build', 'building', 'using', 'used', 'knowledge', 'skills', 'ability', 'including', 'must',
  'should', 'able', 'plus', 'bonus', 'join', 'company', 'candidates', 'candidate', 'required',
  'preferred', 'responsibilities', 'requirements', 'qualifications', 'developer', 'engineer',
  'seeking', 'looking', 'help', 'ship', 'product', 'products', 'teams', 'closely',
])

const WEAK_PHRASES = [
  'worked on',
  'responsible for',
  'helped with',
  'assisted in',
  'tasked with',
  'did',
  'handled',
]

const ACTION_VERBS = [
  'Built',
  'Engineered',
  'Architected',
  'Implemented',
  'Designed',
  'Optimized',
  'Reduced',
  'Automated',
  'Delivered',
  'Launched',
  'Scaled',
  'Integrated',
]

function normalizeToken(word: string): string {
  return word
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9+#.]+$/g, '')
    .replace(/\.+$/, '')
}

function matchesTerm(text: string, term: string, caseSensitive = false): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const flags = caseSensitive ? '' : 'i'
  // Do not match `.js` framework suffixes (e.g. Node.js, Next.js) as standalone `js`
  const prefixBoundary = term.toLowerCase() === 'js' ? '(^|[^a-z0-9.])' : '(^|[^a-z0-9])'
  const re = new RegExp(`${prefixBoundary}${escaped}($|[^a-z0-9])`, flags)
  return re.test(text)
}

function matchesKeywordOrAlias(text: string, canonicalKeyword: string): boolean {
  const spec = SKILL_MAP.get(canonicalKeyword)
  if (!spec) {
    return matchesTerm(text, canonicalKeyword, false)
  }
  return spec.aliases.some((alias) => matchesTerm(text, alias, Boolean(spec.caseSensitive)))
}

export function extractJobKeywords(jdText: string): string[] {
  if (!jdText || jdText.trim().length < 5) return []

  const found: string[] = []
  const seen = new Set<string>()
  const coveredTokens = new Set<string>()
  const jdWithoutCompoundCss = jdText.replace(/\btailwind\s+css\b/gi, 'tailwind')

  // 1. Canonical skills with synonym deduplication
  for (const spec of CANONICAL_SKILLS) {
    const sourceText = spec.canonical === 'css' ? jdWithoutCompoundCss : jdText
    if (matchesKeywordOrAlias(sourceText, spec.canonical) && !seen.has(spec.canonical)) {
      seen.add(spec.canonical)
      found.push(spec.canonical)
      for (const alias of spec.aliases) {
        coveredTokens.add(alias.toLowerCase())
      }
    }
  }

  // Merge 'go' into 'golang' if both were triggered on the same JD
  if (seen.has('go') && seen.has('golang')) {
    const idx = found.indexOf('go')
    if (idx !== -1) found.splice(idx, 1)
    seen.delete('go')
  }

  // 2. Frequent meaningful domain keywords from JD
  const lower = jdText.toLowerCase()
  const freq = new Map<string, number>()
  for (const raw of lower.split(/\s+/)) {
    const clean = normalizeToken(raw)
    if (
      clean.length < 4 ||
      STOP_WORDS.has(clean) ||
      /^\d+$/.test(clean) ||
      seen.has(clean) ||
      coveredTokens.has(clean)
    ) {
      continue
    }
    freq.set(clean, (freq.get(clean) ?? 0) + 1)
  }

  const topExtra = Array.from(freq.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, Math.max(0, 22 - found.length))
    .map(([w]) => w)

  return [...found, ...topExtra].slice(0, 24)
}

export function runAtsAudit(
  resumeText: string,
  jdText: string,
  profile?: ResumeProfile,
): AtsAuditResult {
  const combinedSource = [
    resumeText,
    profile ? `${profile.summary} ${profile.skills.join(' ')} ${profile.bullets.join(' ')}` : '',
  ]
    .filter(Boolean)
    .join('\n')
    .trim()

  const keywords = extractJobKeywords(jdText)

  if (!combinedSource) {
    return {
      score: 0,
      keywordScore: 0,
      impactScore: 0,
      structureScore: 0,
      matchedKeywords: [],
      missingKeywords: keywords,
      impactBulletsCount: 0,
      totalBulletsCount: 0,
      weakPhrasesFound: [],
      sectionChecks: [
        {
          label: 'Email & Contact Info',
          passed: false,
          hint: 'Include a professional email and GitHub/LinkedIn link.',
        },
        {
          label: 'Skills Section',
          passed: false,
          hint: 'List concrete technical skills matching the job description.',
        },
        {
          label: 'Quantified Impact Bullets',
          passed: false,
          hint: 'Add metrics (%, latency, users, tests passed) to at least 2 bullets.',
        },
        {
          label: 'Summary / Headline',
          passed: false,
          hint: 'Add a 2-sentence summary aligned with the target role.',
        },
        {
          label: 'Education',
          passed: false,
          hint: 'Include degree, university, and graduation year.',
        },
      ],
      recommendations: ['Upload or paste your resume above to run an instant ATS audit.'],
    }
  }

  const matchedKeywords: string[] = []
  const missingKeywords: string[] = []

  for (const kw of keywords) {
    if (matchesKeywordOrAlias(combinedSource, kw)) {
      matchedKeywords.push(kw)
    } else {
      missingKeywords.push(kw)
    }
  }

  const keywordScore =
    keywords.length === 0 ? 50 : Math.round((matchedKeywords.length / keywords.length) * 100)

  const profileBullets = profile?.bullets.filter((b) => b.trim().length > 0) ?? []
  const fallbackBullets = resumeText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 25 && !l.includes('@'))

  const bullets = profileBullets.length > 0 ? profileBullets : fallbackBullets

  const impactBulletsCount = bullets.filter((b) =>
    /(\d+%|\d+\+|\d+x|\$\d+|₹\d+|\b\d+\s*(ms|s|sec|users|requests|pages|tests|hours|days|k\b|m\b))/i.test(
      b,
    ),
  ).length

  const impactScore =
    bullets.length === 0
      ? 20
      : Math.min(100, Math.round((impactBulletsCount / Math.max(1, bullets.length)) * 115))

  const weakPhrasesFound = WEAK_PHRASES.filter((wp) => matchesTerm(combinedSource, wp, false))

  const hasSummaryInText =
    resumeText
      .split(/\r?\n/)
      .some((l) => l.trim().length >= 50 && !l.includes('@') && !/^[-•*]/.test(l.trim()))

  const sectionChecks = [
    {
      label: 'Email & Contact Info',
      passed: Boolean(
        profile?.email || /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(combinedSource),
      ),
      hint: 'Include a professional email and GitHub/LinkedIn link.',
    },
    {
      label: 'Skills Section',
      passed: (profile?.skills.length ?? 0) >= 4 || matchedKeywords.length >= 3,
      hint: 'List concrete technical skills matching the job description.',
    },
    {
      label: 'Quantified Impact Bullets',
      passed: impactBulletsCount >= 2,
      hint: 'Add metrics (%, latency, users, tests passed) to at least 2 bullets.',
    },
    {
      label: 'Summary / Headline',
      passed: (profile?.summary.trim().length ?? 0) >= 40 || hasSummaryInText,
      hint: 'Add a 2-sentence summary aligned with the target role.',
    },
    {
      label: 'Education',
      passed: Boolean(
        profile?.education.trim() ||
          /\b(b\.?tech|b\.?e\.?|bachelor|master|m\.?tech|mca|bca|university|college)\b/i.test(
            combinedSource,
          ),
      ),
      hint: 'Include degree, university, and graduation year.',
    },
  ]

  const passedCount = sectionChecks.filter((c) => c.passed).length
  const structureScore = Math.round((passedCount / sectionChecks.length) * 100)

  const totalScore = Math.min(
    100,
    Math.round(keywordScore * 0.6 + impactScore * 0.2 + structureScore * 0.2),
  )

  const recommendations: string[] = []
  if (keywords.length === 0) {
    recommendations.push(
      'Paste a fuller job description with requirements to extract role-specific ATS keywords.',
    )
  } else if (missingKeywords.length > 0) {
    recommendations.push(
      `Add missing JD skills you genuinely know: ${missingKeywords.slice(0, 6).join(', ')}.`,
    )
  }
  if (impactBulletsCount < 2) {
    recommendations.push(
      'Quantify at least 2 project/work bullets with numbers (%, speed, users, or scale).',
    )
  }
  if (weakPhrasesFound.length > 0) {
    recommendations.push(
      `Replace passive phrasing (${weakPhrasesFound.join(', ')}) with strong verbs like Built, Engineered, or Optimized.`,
    )
  }
  if (recommendations.length === 0) {
    recommendations.push(
      'Strong ATS alignment! Focus on tailoring your recruiter cold DM and interview stories.',
    )
  }

  return {
    score: totalScore,
    keywordScore,
    impactScore,
    structureScore,
    matchedKeywords,
    missingKeywords,
    impactBulletsCount,
    totalBulletsCount: bullets.length,
    weakPhrasesFound,
    sectionChecks,
    recommendations,
  }
}

export function generateLocalTailoredOutput(
  profile: ResumeProfile,
  role: string,
  company: string,
  audit: AtsAuditResult,
): TailoredOutput {
  const targetRole = role.trim() || 'Software Developer'
  const targetCompany = company.trim() || 'your team'
  const topMatched = audit.matchedKeywords.slice(0, 5)
  const fallbackSkills = profile.skills.slice(0, 4)
  const skillHighlight =
    topMatched.length > 0
      ? topMatched.join(', ')
      : fallbackSkills.length > 0
        ? fallbackSkills.join(', ')
        : 'modern software development and problem solving'

  const tailoredSummary = `${targetRole} experienced in ${skillHighlight}. Proven track record of building reliable applications, improving performance, and shipping clean, tested software for real users.`

  const bulletUpgrades = profile.bullets.slice(0, 4).map((bullet, idx) => {
    let improved = bullet.trim()
    for (const weak of WEAK_PHRASES) {
      const re = new RegExp(`^${weak}\\s+`, 'i')
      if (re.test(improved)) {
        improved = improved.replace(re, `${ACTION_VERBS[idx % ACTION_VERBS.length]} `)
        break
      }
    }
    if (!/\d/.test(improved)) {
      improved = `${improved.replace(/\.$/, '')} [add metric: e.g., X% faster / N users].`
    }
    return { original: bullet, improved }
  })

  const leadBullet = profile.bullets[0]
    ? ` (${profile.bullets[0].slice(0, 110)}${profile.bullets[0].length > 110 ? '...' : ''})`
    : ''

  const coldDm = `Hi [Name], I noticed ${targetCompany} is hiring for ${targetRole}. I've built projects using ${skillHighlight}${leadBullet} and closely match your requirements. Would love to share my resume—are you open to a quick 5-min chat or referral?`

  const referralMessage = `Hi [Name], hope you're doing well! I'm applying for the ${targetRole} role at ${targetCompany}. My background in ${skillHighlight} aligns strongly with the JD. If you're comfortable, could you refer me? Happy to send my tailored resume and project links. Thanks!`

  const coverNote = `Dear Hiring Team at ${targetCompany},\n\nI am excited to apply for the ${targetRole} position. With hands-on experience in ${skillHighlight}, I focus on shipping reliable, user-friendly software quickly.${profile.bullets[0] ? ` My recent work—including ${profile.bullets[0]}—directly aligns with your stack.` : ''} Thank you for considering my application.\n\nBest regards,\n${profile.fullName || 'Candidate'}`

  const focusSkills = [...audit.matchedKeywords.slice(0, 3), ...audit.missingKeywords.slice(0, 2)]
  const interviewQuestions = [
    {
      question: `Walk me through a challenging project you built with ${focusSkills[0] ?? 'your primary stack'}. What trade-offs did you make?`,
      angle:
        'Explain architecture, why you chose that stack, one bottleneck you hit, and measurable outcome.',
    },
    {
      question: `How would you debug and optimize a slow ${focusSkills[1] ?? 'web/API'} flow in production?`,
      angle: 'Cover profiling/metrics, network/DB bottlenecks, caching, and verifying the fix.',
    },
    {
      question: `The role mentions ${audit.missingKeywords[0] ?? 'scalability & testing'}. How have you approached this or how would you ramp up quickly?`,
      angle:
        'Be honest about current level, link to a similar concept you shipped, and show fast learning.',
    },
    {
      question:
        'Describe a bug that caught you off guard. How did you isolate the root cause and prevent it from recurring?',
      angle: 'Use STAR: Situation -> Root Cause -> Fix -> Automated test or safeguard added.',
    },
    {
      question: `Why ${targetCompany}, and what would you focus on in your first 30 days as ${targetRole}?`,
      angle: 'Connect your shipped projects to their product and show ownership from week one.',
    },
  ]

  return {
    source: 'local',
    tailoredSummary,
    bulletUpgrades,
    coldDm,
    referralMessage,
    coverNote,
    interviewQuestions,
  }
}
