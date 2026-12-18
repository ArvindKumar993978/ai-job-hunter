import type { AiProviderConfig, ResumeProfile, TrackedApplication } from '../types'
import { DEFAULT_MODELS } from './aiService.ts'

const KEYS = {
  profile: 'ai_job_hunter.profile.v1',
  applications: 'ai_job_hunter.applications.v1',
  aiConfig: 'ai_job_hunter.ai_config.v1',
} as const

export const EMPTY_PROFILE: ResumeProfile = {
  fullName: '',
  headline: '',
  email: '',
  phone: '',
  location: '',
  links: '',
  summary: '',
  skills: [],
  bullets: [],
  education: '',
}

export const SAMPLE_PROFILE: ResumeProfile = {
  fullName: 'Aarav Sharma',
  headline: 'Full-Stack Software Engineer (React, TypeScript, Node.js)',
  email: 'aarav.sharma@example.com',
  phone: '+91 98765 43210',
  location: 'Bengaluru, India',
  links: 'github.com/aarav-dev | linkedin.com/in/aarav-sharma',
  summary:
    'Product-focused software engineer with 2+ years of experience building fast React, TypeScript, and Node.js web apps, REST APIs, and responsive user workflows.',
  skills: [
    'React',
    'TypeScript',
    'JavaScript',
    'Node.js',
    'Tailwind CSS',
    'PostgreSQL',
    'REST API',
    'Git',
    'Vite',
    'CI/CD',
  ],
  bullets: [
    'Built a modular React + TypeScript analytics dashboard serving 12,000+ monthly active users and reduced initial bundle size by 34%.',
    'Designed Node.js REST API endpoints with PostgreSQL indexing, cutting median query response time from 410ms to 135ms.',
    'Automated end-to-end UI regression checks in GitHub Actions, catching 90% of checkout layout defects before release.',
    'Collaborated with design and product leads across 6 sprints to launch mobile-first onboarding that lifted completion by 18%.',
  ],
  education: 'B.Tech in Computer Science & Engineering — 2023',
}

export const SAMPLE_JOB = {
  role: 'Frontend Engineer (React / TypeScript)',
  company: 'Razorpay / Fintech Growth Team',
  url: 'https://www.linkedin.com/jobs/',
  jdText: `We are looking for a Frontend Engineer to build high-converting checkout and merchant dashboards.

Responsibilities:
- Build responsive, accessible web applications using React, TypeScript, and Tailwind CSS.
- Optimize bundle size, Core Web Vitals, and client-side performance across desktop and mobile browsers.
- Integrate with REST API services and collaborate closely with backend and product teams.
- Write automated unit and integration tests and participate in code reviews and CI/CD workflows.

Requirements:
- Strong proficiency in JavaScript, TypeScript, React, HTML, and CSS.
- Experience with state management, Vite or Webpack, Git, and debugging tools.
- Bonus: familiarity with Node.js, PostgreSQL, Docker, or analytics instrumentation.`,
}

export function loadProfile(): ResumeProfile {
  try {
    const raw = localStorage.getItem(KEYS.profile)
    if (!raw) return SAMPLE_PROFILE
    const parsed = JSON.parse(raw) as Partial<ResumeProfile>
    return {
      ...EMPTY_PROFILE,
      ...parsed,
      skills: Array.isArray(parsed.skills) ? parsed.skills : [],
      bullets: Array.isArray(parsed.bullets) ? parsed.bullets : [],
    }
  } catch {
    return SAMPLE_PROFILE
  }
}

export function saveProfile(profile: ResumeProfile): void {
  try {
    localStorage.setItem(KEYS.profile, JSON.stringify(profile))
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadApplications(): TrackedApplication[] {
  try {
    const raw = localStorage.getItem(KEYS.applications)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as TrackedApplication[]) : []
  } catch {
    return []
  }
}

export function saveApplications(apps: TrackedApplication[]): void {
  try {
    localStorage.setItem(KEYS.applications, JSON.stringify(apps))
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadAiConfig(): AiProviderConfig {
  try {
    const raw = localStorage.getItem(KEYS.aiConfig)
    if (!raw) {
      return {
        provider: 'gemini',
        apiKey: '',
        model: DEFAULT_MODELS.gemini,
      }
    }
    const parsed = JSON.parse(raw) as Partial<AiProviderConfig>
    const provider = parsed.provider === 'groq' ? 'groq' : 'gemini'
    return {
      provider,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model:
        typeof parsed.model === 'string' && parsed.model.trim()
          ? parsed.model
          : DEFAULT_MODELS[provider],
    }
  } catch {
    return {
      provider: 'gemini',
      apiKey: '',
      model: DEFAULT_MODELS.gemini,
    }
  }
}

export function saveAiConfig(config: AiProviderConfig): void {
  try {
    localStorage.setItem(KEYS.aiConfig, JSON.stringify(config))
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export interface ImportedJobPayload {
  role?: string
  company?: string
  url?: string
  jdText?: string
}

export function parseJobFromHash(hash: string): ImportedJobPayload | null {
  if (!hash || !hash.includes('job=')) return null
  try {
    const match = hash.match(/job=([^&]+)/)
    if (!match?.[1]) return null
    const decoded = decodeURIComponent(match[1])
    const parsed = JSON.parse(decoded) as Record<string, unknown>
    return {
      role: typeof parsed.title === 'string' ? parsed.title : typeof parsed.role === 'string' ? parsed.role : undefined,
      company: typeof parsed.company === 'string' ? parsed.company : undefined,
      url: typeof parsed.url === 'string' ? parsed.url : undefined,
      jdText:
        typeof parsed.description === 'string'
          ? parsed.description
          : typeof parsed.jdText === 'string'
            ? parsed.jdText
            : undefined,
    }
  } catch {
    return null
  }
}
