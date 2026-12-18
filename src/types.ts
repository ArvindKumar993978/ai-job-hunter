export interface ResumeProfile {
  fullName: string
  headline: string
  email: string
  phone: string
  location: string
  links: string
  summary: string
  skills: string[]
  bullets: string[]
  education: string
}

export interface SectionCheck {
  label: string
  passed: boolean
  hint: string
}

export interface AtsAuditResult {
  score: number
  keywordScore: number
  impactScore: number
  structureScore: number
  matchedKeywords: string[]
  missingKeywords: string[]
  impactBulletsCount: number
  totalBulletsCount: number
  weakPhrasesFound: string[]
  sectionChecks: SectionCheck[]
  recommendations: string[]
}

export interface InterviewQuestion {
  question: string
  angle: string
}

export interface TailoredOutput {
  source: 'local' | 'gemini' | 'groq'
  tailoredSummary: string
  bulletUpgrades: Array<{ original: string; improved: string }>
  coldDm: string
  referralMessage: string
  coverNote: string
  interviewQuestions: InterviewQuestion[]
}

export type ApplicationStatus = 'saved' | 'applied' | 'interviewing' | 'offer'

export interface TrackedApplication {
  id: string
  company: string
  role: string
  url: string
  atsScore: number
  status: ApplicationStatus
  updatedAt: number
  notes: string
}

export type AiProvider = 'gemini' | 'groq'

export interface AiProviderConfig {
  provider: AiProvider
  apiKey: string
  model: string
}
