import { Check, Printer, RotateCcw, Sparkles } from 'lucide-react'
import type { ResumeProfile, TailoredOutput } from '../types'

interface ResumePreviewProps {
  profile: ResumeProfile
  tailored: TailoredOutput | null
  onChange: (next: ResumeProfile) => void
  onApplyTailored: () => void
  onLoadSample: () => void
  onClearProfile: () => void
}

export function ResumePreview({
  profile,
  tailored,
  onChange,
  onApplyTailored,
  onLoadSample,
  onClearProfile,
}: ResumePreviewProps) {
  const updateField = <K extends keyof ResumeProfile>(key: K, value: ResumeProfile[K]) => {
    onChange({ ...profile, [key]: value })
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Editor (Hidden during PDF Print) */}
      <div className="no-print space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">ATS Resume Editor</h2>
            <p className="text-xs text-slate-400">
              Single-column layout engineered for 100% ATS readability.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onLoadSample}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              Sample
            </button>
            <button
              type="button"
              onClick={onClearProfile}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        {tailored && (
          <button
            type="button"
            onClick={onApplyTailored}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/25"
          >
            <Sparkles className="h-4 w-4" />
            Apply Tailored Summary & Upgraded Bullets to Resume
          </button>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Full Name</span>
            <input
              type="text"
              value={profile.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              placeholder="Aarav Sharma"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Target Headline</span>
            <input
              type="text"
              value={profile.headline}
              onChange={(e) => updateField('headline', e.target.value)}
              placeholder="Full-Stack Developer"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Email</span>
            <input
              type="email"
              value={profile.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Phone</span>
            <input
              type="text"
              value={profile.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="+91 98765 43210"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Location</span>
            <input
              type="text"
              value={profile.location}
              onChange={(e) => updateField('location', e.target.value)}
              placeholder="Bengaluru / Remote"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Portfolio / GitHub / LinkedIn</span>
            <input
              type="text"
              value={profile.links}
              onChange={(e) => updateField('links', e.target.value)}
              placeholder="github.com/you | linkedin.com/in/you"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-slate-300">Professional Summary</span>
          <textarea
            rows={3}
            value={profile.summary}
            onChange={(e) => updateField('summary', e.target.value)}
            placeholder="2-3 concise lines highlighting strengths and impact..."
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-300">Skills (comma separated)</span>
          <input
            type="text"
            value={profile.skills.join(', ')}
            onChange={(e) =>
              updateField(
                'skills',
                e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              )
            }
            placeholder="React, TypeScript, Node.js, PostgreSQL, Docker"
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-300">
            Experience / Project Bullets (one per line)
          </span>
          <textarea
            rows={6}
            value={profile.bullets.join('\n')}
            onChange={(e) =>
              updateField(
                'bullets',
                e.target.value
                  .split('\n')
                  .map((line) => line.replace(/^[-*•]\s*/, '').trim())
                  .filter(Boolean),
              )
            }
            placeholder="Built X using Y, reducing load latency by 35%..."
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-300">Education</span>
          <input
            type="text"
            value={profile.education}
            onChange={(e) => updateField('education', e.target.value)}
            placeholder="B.Tech in Computer Science — 2024"
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </label>
      </div>

      {/* Right Printable A4 ATS Sheet */}
      <div className="space-y-3 lg:col-span-7">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Check className="h-4 w-4 text-emerald-400" />
            ATS-Safe Single-Column A4 Preview (no tables, no multi-column traps)
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Printer className="h-4 w-4" />
            Export ATS PDF
          </button>
        </div>

        <article className="print-resume mx-auto max-w-[794px] break-words rounded-xl bg-white p-5 text-slate-900 shadow-2xl sm:p-10">
          <header className="border-b border-slate-300 pb-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              {profile.fullName || 'Your Name'}
            </h1>
            {profile.headline && (
              <p className="mt-0.5 text-sm font-medium text-slate-700">{profile.headline}</p>
            )}
            <p className="mt-1.5 text-xs text-slate-600">
              {[profile.email, profile.phone, profile.location, profile.links]
                .filter(Boolean)
                .join('  •  ') || 'email@example.com  •  +91 98765 43210  •  City, Country'}
            </p>
          </header>

          {profile.summary && (
            <section className="mt-4">
              <h2 className="border-b border-slate-200 pb-1 text-xs font-bold tracking-wider text-slate-800 uppercase">
                Summary
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-800">{profile.summary}</p>
            </section>
          )}

          {profile.skills.length > 0 && (
            <section className="mt-4">
              <h2 className="border-b border-slate-200 pb-1 text-xs font-bold tracking-wider text-slate-800 uppercase">
                Skills
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-800">
                {profile.skills.join(' • ')}
              </p>
            </section>
          )}

          {profile.bullets.length > 0 && (
            <section className="mt-4">
              <h2 className="border-b border-slate-200 pb-1 text-xs font-bold tracking-wider text-slate-800 uppercase">
                Experience &amp; Key Projects
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-800">
                {profile.bullets.map((bullet, index) => (
                  <li key={`${index}-${bullet.slice(0, 12)}`}>{bullet}</li>
                ))}
              </ul>
            </section>
          )}

          {profile.education && (
            <section className="mt-4">
              <h2 className="border-b border-slate-200 pb-1 text-xs font-bold tracking-wider text-slate-800 uppercase">
                Education
              </h2>
              <p className="mt-2 text-xs text-slate-800">{profile.education}</p>
            </section>
          )}
        </article>
      </div>
    </div>
  )
}
