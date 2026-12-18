import assert from 'node:assert/strict'
import test from 'node:test'
import {
  extractJobKeywords,
  generateLocalTailoredOutput,
  runAtsAudit,
} from '../src/lib/atsEngine.ts'
import { parseResumeTextToProfile, pdfTextItemsToLines } from '../src/lib/resumeParserCore.ts'
import { parseJobFromHash } from '../src/lib/storage.ts'

test('extractJobKeywords handles skill aliases cleanly without duplicates or false prose matches', () => {
  const jd = `
    We are hiring a Full-Stack Engineer to go build systems using NodeJS, NextJS, Tailwind,
    RESTful APIs, k8s, PostgreSQL, React, TypeScript, and CI/CD pipelines.
  `
  const keywords = extractJobKeywords(jd)
  assert.ok(keywords.includes('react'))
  assert.ok(keywords.includes('typescript'))
  assert.ok(keywords.includes('node.js'))
  assert.ok(keywords.includes('next.js'))
  assert.ok(keywords.includes('tailwind css'))
  assert.ok(keywords.includes('rest api'))
  assert.ok(keywords.includes('kubernetes'))
  assert.ok(keywords.includes('postgresql'))
  assert.ok(keywords.includes('ci/cd'))
  // Lowercase "to go build" should NOT trigger Go programming language
  assert.ok(!keywords.includes('go'))
})

test('extractJobKeywords strips trailing punctuation and never emits duplicate tokens like css.', () => {
  const jd = 'Build interfaces with HTML, and CSS. Focus on responsive CSS. layouts and React.'
  const keywords = extractJobKeywords(jd)
  assert.ok(keywords.includes('css'))
  assert.ok(!keywords.includes('css.'), `Unexpected punctuated duplicate keyword in ${keywords.join(', ')}`)
})

test('runAtsAudit matches canonical aliases and avoids passive-phrase substring bugs', () => {
  const jd = 'Seeking React, Node.js, Next.js, Tailwind CSS, Kubernetes, REST API engineer.'
  const resume = `
    Riya Sen
    riya@example.com | github.com/riyasen
    Full-stack engineer building high-throughput portals and mobile-ready web apps.
    Skills: ReactJS, NodeJS, NextJS, Tailwind, k8s, RESTful APIs
    - Built dashboard serving 15k users, cutting p95 load latency by 38%.
    - Engineered candidate screening pipeline with 99% uptime on Android WebView tests.
    B.Tech CSE 2024
  `

  const audit = runAtsAudit(resume, jd)
  assert.equal(audit.missingKeywords.length, 0)
  assert.equal(audit.keywordScore, 100)
  // "candidate" & "android" contain substring "did" — must NOT trigger weak phrase "did"!
  assert.equal(audit.weakPhrasesFound.length, 0)
  assert.ok(audit.score >= 80, `Expected score >= 80, got ${audit.score}`)
})

test('runAtsAudit returns 0 score cleanly for completely empty resume', () => {
  const jd = 'Looking for Python, FastAPI, Docker engineer.'
  const audit = runAtsAudit('', jd)
  assert.equal(audit.score, 0)
  assert.equal(audit.matchedKeywords.length, 0)
  assert.ok(audit.missingKeywords.includes('python'))
})

test('pdfTextItemsToLines reconstructs multi-line PDF chunks and inline bullets', () => {
  const chunks = [
    { str: 'Aarav', transform: [1, 0, 0, 1, 40, 760] },
    { str: 'Sharma', transform: [1, 0, 0, 1, 90, 760] },
    { str: 'Full-Stack Developer', transform: [1, 0, 0, 1, 40, 742] },
    { str: 'aarav@dev.io • +91 9876543210', transform: [1, 0, 0, 1, 40, 725] },
    { str: 'Built JavaScript apps • Deployed Node.js APIs', transform: [1, 0, 0, 1, 40, 680] },
  ]
  const lines = pdfTextItemsToLines(chunks)
  assert.equal(lines[0], 'Aarav Sharma')
  assert.equal(lines[1], 'Full-Stack Developer')
  assert.ok(lines.some((l) => l.startsWith('• Deployed Node.js APIs')))
})

test('parseResumeTextToProfile respects JavaScript vs Java boundary and does not invent defaults', () => {
  const raw = `
    Neha Gupta
    Frontend Engineer
    neha@example.com
    • Built React and JavaScript components used by 5,000+ daily shoppers.
  `
  const profile = parseResumeTextToProfile(raw)
  assert.equal(profile.fullName, 'Neha Gupta')
  assert.equal(profile.headline, 'Frontend Engineer')
  assert.equal(profile.email, 'neha@example.com')
  assert.ok(profile.skills.includes('JavaScript'))
  assert.ok(profile.skills.includes('React'))
  assert.ok(!profile.skills.includes('Java'), 'JavaScript must not trigger Java')
  assert.equal(profile.location, '')
  assert.equal(profile.education, '')
})

test('generateLocalTailoredOutput degrades cleanly with empty skills and adds honest metric placeholder', () => {
  const emptyProfile = {
    fullName: '',
    headline: '',
    email: '',
    phone: '',
    location: '',
    links: '',
    summary: '',
    skills: [],
    bullets: ['Worked on backend API endpoints for customer billing.'],
    education: '',
  }
  const audit = runAtsAudit('', 'Looking for Python SQL developer', emptyProfile)
  const output = generateLocalTailoredOutput(emptyProfile, '', '', audit)

  assert.ok(!output.tailoredSummary.includes('experienced in .'))
  assert.ok(output.bulletUpgrades[0].improved.startsWith('Built backend API endpoints'))
  assert.ok(output.bulletUpgrades[0].improved.includes('[add metric'))
  assert.equal(output.interviewQuestions.length, 5)
})

test('parseJobFromHash imports extension payload and handles invalid hashes gracefully', () => {
  const payload = {
    title: 'Backend Intern',
    company: 'Zerodha',
    url: 'https://linkedin.com/jobs/view/123',
    description: 'Node.js, PostgreSQL, Redis',
  }
  const hash = `#job=${encodeURIComponent(JSON.stringify(payload))}`
  const parsed = parseJobFromHash(hash)

  assert.equal(parsed?.role, 'Backend Intern')
  assert.equal(parsed?.company, 'Zerodha')
  assert.equal(parsed?.jdText, 'Node.js, PostgreSQL, Redis')
  assert.equal(parseJobFromHash('#job=%bad-json'), null)
  assert.equal(parseJobFromHash(''), null)
})
