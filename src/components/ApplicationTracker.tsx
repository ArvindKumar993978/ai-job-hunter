import { Download, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { ApplicationStatus, TrackedApplication } from '../types'

interface ApplicationTrackerProps {
  applications: TrackedApplication[]
  onUpdateStatus: (id: string, status: ApplicationStatus) => void
  onUpdateNotes: (id: string, notes: string) => void
  onDelete: (id: string) => void
  onAddManual: (app: Omit<TrackedApplication, 'id' | 'updatedAt'>) => void
}

const STATUS_OPTIONS: Array<{ value: ApplicationStatus; label: string; badge: string }> = [
  { value: 'saved', label: 'Saved', badge: 'bg-slate-700 text-slate-200' },
  { value: 'applied', label: 'Applied', badge: 'bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/40' },
  {
    value: 'interviewing',
    label: 'Interviewing',
    badge: 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40',
  },
  { value: 'offer', label: 'Offer', badge: 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40' },
]

export function ApplicationTracker({
  applications,
  onUpdateStatus,
  onUpdateNotes,
  onDelete,
  onAddManual,
}: ApplicationTrackerProps) {
  const [filter, setFilter] = useState<'all' | ApplicationStatus>('all')
  const [company, setCompany] = useState('')
  const [role, setRole] = useState('')
  const [url, setUrl] = useState('')

  const visible =
    filter === 'all' ? applications : applications.filter((item) => item.status === filter)

  const counts = STATUS_OPTIONS.reduce<Record<ApplicationStatus, number>>(
    (acc, st) => {
      acc[st.value] = applications.filter((a) => a.status === st.value).length
      return acc
    },
    { saved: 0, applied: 0, interviewing: 0, offer: 0 },
  )

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!company.trim() || !role.trim()) return
    onAddManual({
      company: company.trim(),
      role: role.trim(),
      url: url.trim(),
      atsScore: 0,
      status: 'saved',
      notes: '',
    })
    setCompany('')
    setRole('')
    setUrl('')
  }

  const handleExportCsv = () => {
    const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`
    const rows = [
      ['Company', 'Role', 'Status', 'ATS Score', 'URL', 'Notes', 'Updated'],
      ...applications.map((a) => [
        a.company,
        a.role,
        a.status,
        a.atsScore,
        a.url,
        a.notes,
        new Date(a.updatedAt).toISOString(),
      ]),
    ]
    const csv = rows.map((r) => r.map(escape).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const href = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = href
    link.download = `ai-job-hunter-applications-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(href)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-400">
          Stored 100% locally in your browser. Export CSV anytime for backup.
        </div>
        <button
          type="button"
          disabled={applications.length === 0}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STATUS_OPTIONS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter((prev) => (prev === item.value ? 'all' : item.value))}
            className={`rounded-2xl border p-4 text-left transition ${
              filter === item.value
                ? 'border-indigo-500 bg-indigo-500/10'
                : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
            }`}
          >
            <div className="text-xs font-medium text-slate-400">{item.label}</div>
            <div className="mt-1 text-2xl font-bold text-white">{counts[item.value]}</div>
          </button>
        ))}
      </div>

      <form
        onSubmit={handleManualSubmit}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-4"
      >
        <input
          type="text"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="Company name"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
        />
        <input
          type="text"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="Job title"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
        />
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Job URL (optional)"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Add Role
        </button>
      </form>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
          No tracked applications yet. Analyze a job description and click{' '}
          <span className="font-semibold text-slate-200">Save to Tracker</span>, or add one above.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((app) => (
            <div
              key={app.id}
              className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-white">{app.role}</h3>
                  <span className="text-sm text-slate-400">@ {app.company}</span>
                  {app.atsScore > 0 && (
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                      {app.atsScore}% ATS
                    </span>
                  )}
                  {app.url && (
                    <a
                      href={app.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                    >
                      Posting
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <input
                  type="text"
                  value={app.notes}
                  onChange={(e) => onUpdateNotes(app.id, e.target.value)}
                  placeholder="Add follow-up notes, recruiter name, referral status..."
                  className="w-full rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={app.status}
                  onChange={(e) => onUpdateStatus(app.id, e.target.value as ApplicationStatus)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-white focus:border-indigo-500 focus:outline-none"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onDelete(app.id)}
                  aria-label="Delete application"
                  className="rounded-lg border border-slate-800 p-2 text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
