import {
  AlertCircle,
  BookmarkPlus,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileText,
  KeyRound,
  Layers,
  Puzzle,
  Sparkles,
  Upload,
  Wand2,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AiSettingsModal } from './components/AiSettingsModal'
import { ApplicationTracker } from './components/ApplicationTracker'
import { ResumePreview } from './components/ResumePreview'
import { generateAiTailoredOutput } from './lib/aiService'
import { generateLocalTailoredOutput, runAtsAudit } from './lib/atsEngine'
import { loadCloudState, saveCloudState, trackAnalyticsEvent } from './lib/firebaseSync'
import { extractTextFromFile, parseResumeTextToProfile } from './lib/pdfParser'
import {
  EMPTY_PROFILE,
  SAMPLE_JOB,
  SAMPLE_PROFILE,
  loadAiConfig,
  loadApplications,
  loadProfile,
  parseJobFromHash,
  saveAiConfig,
  saveApplications,
  saveProfile,
} from './lib/storage'
import type {
  AiProviderConfig,
  ApplicationStatus,
  ResumeProfile,
  TailoredOutput,
  TrackedApplication,
} from './types'

type ActiveTab = 'analyzer' | 'resume' | 'tracker'

function profileToPlainText(profile: ResumeProfile): string {
  return [
    profile.fullName,
    profile.headline,
    [profile.email, profile.phone, profile.location, profile.links].filter(Boolean).join(' | '),
    profile.summary,
    profile.skills.join(', '),
    profile.bullets.join('\n'),
    profile.education,
  ]
    .filter(Boolean)
    .join('\n')
}

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard API may be blocked on insecure origins
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : label}
    </button>
  )
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('analyzer')
  const [profile, setProfile] = useState<ResumeProfile>(() => loadProfile())
  const [rawResumeOverride, setRawResumeOverride] = useState<string | null>(null)
  const [role, setRole] = useState(SAMPLE_JOB.role)
  const [company, setCompany] = useState(SAMPLE_JOB.company)
  const [jobUrl, setJobUrl] = useState(SAMPLE_JOB.url)
  const [jdText, setJdText] = useState(SAMPLE_JOB.jdText)
  const [importedBanner, setImportedBanner] = useState(false)

  const [applications, setApplications] = useState<TrackedApplication[]>(() => loadApplications())
  const [aiConfig, setAiConfig] = useState<AiProviderConfig>(() => loadAiConfig())
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [extensionTipOpen, setExtensionTipOpen] = useState(false)

  const [aiTailored, setAiTailored] = useState<TailoredOutput | null>(null)
  const [uploadStatus, setUploadStatus] = useState<string>('')
  const [errorBanner, setErrorBanner] = useState<string>('')
  const [isAiLoading, setIsAiLoading] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)
  const [cloudSynced, setCloudSynced] = useState(false)
  const cloudReadyRef = useRef(false)

  useEffect(() => {
    let active = true
    loadCloudState().then((remote) => {
      if (!active) return
      if (remote) {
        setCloudSynced(true)
        if (remote.applications && remote.applications.length > 0 && loadApplications().length === 0) {
          setApplications(remote.applications)
        }
        if (remote.profile && remote.profile.fullName && !localStorage.getItem('ai_job_hunter.profile.v1')) {
          setProfile(remote.profile)
        }
      }
      cloudReadyRef.current = true
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    saveProfile(profile)
  }, [profile])

  useEffect(() => {
    saveApplications(applications)
  }, [applications])

  useEffect(() => {
    if (!cloudReadyRef.current) return
    const timer = window.setTimeout(() => {
      saveCloudState({ profile, applications }).then((ok) => {
        if (ok) setCloudSynced(true)
      })
    }, 800)
    return () => window.clearTimeout(timer)
  }, [profile, applications])

  useEffect(() => {
    saveAiConfig(aiConfig)
  }, [aiConfig])

  useEffect(() => {
    const syncHash = () => {
      const imported = parseJobFromHash(window.location.hash)
      if (!imported) return
      if (imported.role) setRole(imported.role)
      if (imported.company) setCompany(imported.company)
      setJobUrl(imported.url ?? '')
      if (imported.jdText) setJdText(imported.jdText)
      setAiTailored(null)
      setImportedBanner(true)
      setActiveTab('analyzer')
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }

    syncHash()
    window.addEventListener('hashchange', syncHash)
    return () => window.removeEventListener('hashchange', syncHash)
  }, [])

  const resumeText = useMemo(() => {
    return rawResumeOverride !== null ? rawResumeOverride : profileToPlainText(profile)
  }, [profile, rawResumeOverride])

  const audit = useMemo(() => {
    return runAtsAudit(resumeText, jdText, profile)
  }, [resumeText, jdText, profile])

  const localTailored = useMemo(() => {
    return generateLocalTailoredOutput(profile, role, company, audit)
  }, [profile, role, company, audit])

  const activeTailored = aiTailored ?? localTailored

  const handleResumeUpload = async (file: File | undefined) => {
    if (!file) return
    setErrorBanner('')
    setUploadStatus('Parsing resume in browser...')
    try {
      const text = await extractTextFromFile(file)
      const parsed = parseResumeTextToProfile(text)
      setProfile(parsed)
      setRawResumeOverride(text)
      setAiTailored(null)
      setUploadStatus(`Loaded "${file.name}" (${text.split(/\s+/).filter(Boolean).length} words)`)
      trackAnalyticsEvent('resume_uploaded', { file_type: file.name.split('.').pop() || 'unknown' })
    } catch (err) {
      setUploadStatus('')
      setErrorBanner(err instanceof Error ? err.message : 'Failed to read resume file.')
    }
  }

  const handleAiBoost = async () => {
    if (!aiConfig.apiKey.trim()) {
      setSettingsOpen(true)
      return
    }
    setErrorBanner('')
    setIsAiLoading(true)
    try {
      const result = await generateAiTailoredOutput(aiConfig, profile, role, company, jdText, audit)
      setAiTailored(result)
      trackAnalyticsEvent('ai_boost_used', { provider: aiConfig.provider })
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'AI boost request failed.')
    } finally {
      setIsAiLoading(false)
    }
  }

  const handleApplyTailoredToResume = () => {
    const upgradedBullets =
      activeTailored.bulletUpgrades.length > 0
        ? activeTailored.bulletUpgrades.map((item) => item.improved)
        : profile.bullets

    const nextProfile: ResumeProfile = {
      ...profile,
      summary: activeTailored.tailoredSummary,
      bullets: upgradedBullets,
    }
    setProfile(nextProfile)
    setRawResumeOverride(null)
    setActiveTab('resume')
  }

  const handleSaveToTracker = () => {
    const cleanCompany = company.trim() || 'Target Company'
    const cleanRole = role.trim() || 'Target Role'
    const cleanUrl = jobUrl.trim()
    const summaryNote = `Matched ${audit.matchedKeywords.length}/${
      audit.matchedKeywords.length + audit.missingKeywords.length
    } JD keywords`

    setApplications((prev) => {
      const existingIdx = prev.findIndex(
        (item) =>
          item.company.toLowerCase() === cleanCompany.toLowerCase() &&
          item.role.toLowerCase() === cleanRole.toLowerCase(),
      )
      if (existingIdx !== -1) {
        return prev.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                url: cleanUrl || item.url,
                atsScore: audit.score,
                updatedAt: Date.now(),
                notes: item.notes || summaryNote,
              }
            : item,
        )
      }
      const newApp: TrackedApplication = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        company: cleanCompany,
        role: cleanRole,
        url: cleanUrl,
        atsScore: audit.score,
        status: 'saved',
        updatedAt: Date.now(),
        notes: summaryNote,
      }
      return [newApp, ...prev]
    })
    setSavedNotice(true)
    trackAnalyticsEvent('job_saved', { ats_score: audit.score })
    setTimeout(() => setSavedNotice(false), 2000)
  }

  const handleAddSkillFromGap = (skill: string) => {
    setProfile((prev) => {
      const exists = prev.skills.some((s) => s.toLowerCase() === skill.toLowerCase())
      if (exists) return prev
      return { ...prev, skills: [...prev.skills, skill] }
    })
    setAiTailored(null)
  }

  const scoreTone =
    audit.score >= 75
      ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
      : audit.score >= 50
        ? 'text-amber-300 border-amber-500/40 bg-amber-500/10'
        : 'text-rose-300 border-rose-500/40 bg-rose-500/10'

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar (hidden on print) */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">AI Job Hunter</h1>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                  {cloudSynced ? 'Firebase Synced' : '$0 Local-First'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                ATS Scorer • Resume Tailor • Cold Outreach • Job Tracker
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'analyzer', label: 'Analyzer & Tailor', icon: Sparkles },
                { id: 'resume', label: 'ATS Resume & PDF', icon: FileText },
                { id: 'tracker', label: `Tracker (${applications.length})`, icon: Layers },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id)
                    trackAnalyticsEvent('tab_view', { tab: tab.id })
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    activeTab === tab.id
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/40'
                      : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              )
            })}

            <button
              type="button"
              onClick={() => setExtensionTipOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <Puzzle className="h-3.5 w-3.5 text-indigo-400" />
              Extension
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <KeyRound className="h-3.5 w-3.5 text-amber-400" />
              {aiConfig.apiKey.trim()
                ? `${aiConfig.provider === 'gemini' ? 'Gemini' : 'Groq'} Key Active`
                : 'Add Free AI Key'}
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {importedBanner && (
          <div className="no-print mb-5 flex items-center justify-between gap-3 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-200">
            <span>
              Imported job posting from the browser extension:{' '}
              <strong className="text-white">{role}</strong> at{' '}
              <strong className="text-white">{company || 'Company'}</strong>.
            </span>
            <button
              type="button"
              onClick={() => setImportedBanner(false)}
              className="font-semibold text-indigo-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {extensionTipOpen && (
          <div className="no-print mb-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 text-xs text-slate-300">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <h2 className="text-sm font-semibold text-white">
                  1-Click Job Grabber Extension (Chrome / Edge / Orbit Desktop)
                </h2>
                <p>
                  Load the included <code className="rounded bg-slate-800 px-1.5 py-0.5">extension/</code>{' '}
                  folder via <strong className="text-white">chrome://extensions</strong> &rarr; enable{' '}
                  <strong className="text-white">Developer Mode</strong> &rarr;{' '}
                  <strong className="text-white">Load unpacked</strong>. Visit any LinkedIn, Naukri,
                  Internshala, or Indeed job posting and click <strong className="text-white">Grab Job &amp; Tailor</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExtensionTipOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {errorBanner && (
          <div className="no-print mb-5 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorBanner}</span>
          </div>
        )}

        {activeTab === 'analyzer' && (
          <div className="space-y-6">
            {/* Inputs Grid */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Resume Upload + Profile Text */}
              <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-white">1. Your Resume</h2>
                    <p className="text-xs text-slate-400">
                      Upload PDF/TXT (parsed locally) or edit directly.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-white ring-1 ring-slate-700 hover:bg-slate-700">
                    <Upload className="h-3.5 w-3.5 text-indigo-400" />
                    Upload PDF / TXT
                    <input
                      type="file"
                      accept=".pdf,.txt,.md"
                      className="hidden"
                      onChange={(e) => handleResumeUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>

                {uploadStatus && (
                  <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 ring-1 ring-emerald-500/30">
                    {uploadStatus}
                  </div>
                )}

                <textarea
                  rows={12}
                  value={resumeText}
                  onChange={(e) => {
                    const value = e.target.value
                    setRawResumeOverride(value)
                    setProfile(parseResumeTextToProfile(value))
                    setAiTailored(null)
                  }}
                  placeholder="Paste your resume text or upload a PDF above..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs leading-relaxed text-slate-200 focus:border-indigo-500 focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    Detected: <strong className="text-slate-200">{profile.skills.length}</strong>{' '}
                    skills, <strong className="text-slate-200">{profile.bullets.length}</strong>{' '}
                    bullets
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('resume')}
                    className="font-medium text-indigo-400 hover:text-indigo-300"
                  >
                    Open Structured Editor &rarr;
                  </button>
                </div>
              </section>

              {/* Right: Target Job Description */}
              <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-white">2. Target Job Description</h2>
                    <p className="text-xs text-slate-400">
                      Paste any job description or import from the extension.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRole(SAMPLE_JOB.role)
                        setCompany(SAMPLE_JOB.company)
                        setJobUrl(SAMPLE_JOB.url)
                        setJdText(SAMPLE_JOB.jdText)
                        setAiTailored(null)
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                    >
                      Load Sample JD
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveToTracker}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      {savedNotice ? (
                        <ClipboardCheck className="h-3.5 w-3.5" />
                      ) : (
                        <BookmarkPlus className="h-3.5 w-3.5" />
                      )}
                      {savedNotice ? 'Saved!' : 'Save to Tracker'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => {
                      setRole(e.target.value)
                      setAiTailored(null)
                    }}
                    placeholder="Role Title"
                    className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => {
                      setCompany(e.target.value)
                      setAiTailored(null)
                    }}
                    placeholder="Company Name"
                    className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="url"
                    value={jobUrl}
                    onChange={(e) => setJobUrl(e.target.value)}
                    placeholder="Job URL (optional)"
                    className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <textarea
                  rows={10}
                  value={jdText}
                  onChange={(e) => {
                    setJdText(e.target.value)
                    setAiTailored(null)
                  }}
                  placeholder="Paste full job description requirements & responsibilities..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs leading-relaxed text-slate-200 focus:border-indigo-500 focus:outline-none"
                />
              </section>
            </div>

            {/* ATS Score + Breakdown */}
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-semibold text-white">Instant ATS Score</h3>
                    <p className="text-xs text-slate-400">
                      Keywords (60%) + Quantified Impact (20%) + Structure (20%)
                    </p>
                  </div>
                  <div className={`rounded-2xl border px-4 py-2 text-center ${scoreTone}`}>
                    <div className="text-2xl font-extrabold">{audit.score}%</div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                    <div className="text-[11px] text-slate-400">Keywords</div>
                    <div className="mt-0.5 text-sm font-bold text-white">{audit.keywordScore}%</div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                    <div className="text-[11px] text-slate-400">Impact</div>
                    <div className="mt-0.5 text-sm font-bold text-white">{audit.impactScore}%</div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                    <div className="text-[11px] text-slate-400">Structure</div>
                    <div className="mt-0.5 text-sm font-bold text-white">
                      {audit.structureScore}%
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-emerald-300">
                    Matched Keywords ({audit.matchedKeywords.length})
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {audit.matchedKeywords.length === 0 ? (
                      <span className="text-xs text-slate-500">No JD keywords matched yet.</span>
                    ) : (
                      audit.matchedKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30"
                        >
                          {kw}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-rose-300">
                      Missing Keywords ({audit.missingKeywords.length})
                    </div>
                    {audit.missingKeywords.length > 0 && (
                      <span className="text-[11px] text-slate-500">Click if you know it</span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {audit.missingKeywords.length === 0 ? (
                      <span className="text-xs text-emerald-300">
                        Great match — no missing technical keywords detected!
                      </span>
                    ) : (
                      audit.missingKeywords.map((kw) => (
                        <button
                          key={kw}
                          type="button"
                          onClick={() => handleAddSkillFromGap(kw)}
                          title={`Add "${kw}" to your skills if you know it`}
                          className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-200 ring-1 ring-rose-500/30 transition hover:bg-emerald-500/20 hover:text-emerald-200 hover:ring-emerald-500/40"
                        >
                          + {kw}
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-slate-800 pt-3">
                  {audit.sectionChecks.map((check) => (
                    <div key={check.label} className="flex items-start gap-2 text-xs">
                      {check.passed ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                      )}
                      <div>
                        <span className="font-medium text-slate-200">{check.label}</span>
                        {!check.passed && (
                          <span className="ml-1.5 text-slate-400">— {check.hint}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {audit.recommendations.length > 0 && (
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-100">
                    <div className="font-semibold text-amber-300">Top Next Actions</div>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] text-amber-100/90">
                      {audit.recommendations.map((rec, idx) => (
                        <li key={idx}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Tailored Kit */}
              <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-white">
                        Tailored Application Kit
                      </h3>
                      <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                        Engine: {activeTailored.source === 'local' ? 'Instant Local' : activeTailored.source.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Truthful upgrades grounded strictly in your resume profile.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleAiBoost}
                      disabled={isAiLoading}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      {isAiLoading
                        ? 'Boosting with AI...'
                        : aiConfig.apiKey.trim()
                          ? `Boost with ${aiConfig.provider === 'gemini' ? 'Gemini' : 'Groq'}`
                          : 'Upgrade with Free AI Key'}
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyTailoredToResume}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Apply &amp; Export PDF
                    </button>
                  </div>
                </div>

                {/* Tailored Summary */}
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">Tailored Summary</span>
                    <CopyButton text={activeTailored.tailoredSummary} />
                  </div>
                  <p className="text-xs leading-relaxed text-slate-200">
                    {activeTailored.tailoredSummary}
                  </p>
                </div>

                {/* Bullet Upgrades */}
                {activeTailored.bulletUpgrades.length > 0 && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-300">
                        Sharpened Resume Bullets
                      </span>
                      <CopyButton
                        text={activeTailored.bulletUpgrades.map((b) => `- ${b.improved}`).join('\n')}
                        label="Copy All"
                      />
                    </div>
                    <div className="space-y-2.5">
                      {activeTailored.bulletUpgrades.map((pair, idx) => {
                        const changed = pair.improved.trim() !== pair.original.trim()
                        return (
                          <div key={idx} className="rounded-lg border border-slate-800/80 bg-slate-900/60 p-2.5">
                            {changed ? (
                              <>
                                <div className="text-[11px] text-slate-500 line-through">
                                  {pair.original}
                                </div>
                                <div className="mt-1 text-xs font-medium text-emerald-200">
                                  &rarr; {pair.improved}
                                </div>
                              </>
                            ) : (
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-xs text-slate-200">{pair.improved}</span>
                                <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                                  Already strong ✓
                                </span>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Cold DM & Referral */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-300">
                        Recruiter / Founder Cold DM
                      </span>
                      <CopyButton text={activeTailored.coldDm} />
                    </div>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-slate-300">
                      {activeTailored.coldDm}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-300">
                        Employee Referral Note
                      </span>
                      <CopyButton text={activeTailored.referralMessage} />
                    </div>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-slate-300">
                      {activeTailored.referralMessage}
                    </p>
                  </div>
                </div>

                {/* Cover Note */}
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">Short Cover Note</span>
                    <CopyButton text={activeTailored.coverNote} />
                  </div>
                  <p className="whitespace-pre-line text-xs leading-relaxed text-slate-300">
                    {activeTailored.coverNote}
                  </p>
                </div>

                {/* Interview Prep */}
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <span className="text-xs font-semibold text-slate-300">
                    5 Likely Interview Questions
                  </span>
                  <div className="mt-2.5 space-y-2">
                    {activeTailored.interviewQuestions.map((item, idx) => (
                      <div key={idx} className="rounded-lg border border-slate-800/80 bg-slate-900/60 p-2.5">
                        <div className="text-xs font-medium text-white">
                          {idx + 1}. {item.question}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">Tip: {item.angle}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'resume' && (
          <ResumePreview
            profile={profile}
            tailored={activeTailored}
            onChange={(next) => {
              setProfile(next)
              setRawResumeOverride(null)
            }}
            onApplyTailored={handleApplyTailoredToResume}
            onLoadSample={() => {
              setProfile(SAMPLE_PROFILE)
              setRawResumeOverride(null)
            }}
            onClearProfile={() => {
              setProfile(EMPTY_PROFILE)
              setRawResumeOverride('')
            }}
          />
        )}

        {activeTab === 'tracker' && (
          <ApplicationTracker
            applications={applications}
            onUpdateStatus={(id, status: ApplicationStatus) =>
              setApplications((prev) =>
                prev.map((item) =>
                  item.id === id ? { ...item, status, updatedAt: Date.now() } : item,
                ),
              )
            }
            onUpdateNotes={(id, notes) =>
              setApplications((prev) =>
                prev.map((item) =>
                  item.id === id ? { ...item, notes, updatedAt: Date.now() } : item,
                ),
              )
            }
            onDelete={(id) => setApplications((prev) => prev.filter((item) => item.id !== id))}
            onAddManual={(app) =>
              setApplications((prev) => [
                {
                  ...app,
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  updatedAt: Date.now(),
                },
                ...prev,
              ])
            }
          />
        )}
      </main>

      {settingsOpen && (
        <AiSettingsModal
          isOpen={settingsOpen}
          config={aiConfig}
          onClose={() => setSettingsOpen(false)}
          onSave={setAiConfig}
        />
      )}
    </div>
  )
}
