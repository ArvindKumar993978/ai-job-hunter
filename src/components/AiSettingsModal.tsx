import { KeyRound, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'
import { DEFAULT_MODELS } from '../lib/aiService'
import type { AiProvider, AiProviderConfig } from '../types'

interface AiSettingsModalProps {
  isOpen: boolean
  config: AiProviderConfig
  onClose: () => void
  onSave: (next: AiProviderConfig) => void
}

export function AiSettingsModal({ isOpen, config, onClose, onSave }: AiSettingsModalProps) {
  const [provider, setProvider] = useState<AiProvider>(config.provider)
  const [apiKey, setApiKey] = useState(config.apiKey)
  const [model, setModel] = useState(config.model)

  if (!isOpen) return null

  const handleProviderChange = (nextProvider: AiProvider) => {
    setProvider(nextProvider)
    setModel(DEFAULT_MODELS[nextProvider])
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave({
      provider,
      apiKey: apiKey.trim(),
      model: model.trim() || DEFAULT_MODELS[provider],
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-indigo-500/20 p-2 text-indigo-300">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Optional Free AI Boost (BYO Key)</h2>
              <p className="text-xs text-slate-400">
                100% client-side. No backend server sees or stores your key.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {(['gemini', 'groq'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleProviderChange(item)}
                className={`rounded-xl border p-3 text-left transition ${
                  provider === item
                    ? 'border-indigo-500 bg-indigo-500/15 text-white'
                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="text-sm font-semibold">
                  {item === 'gemini' ? 'Google Gemini' : 'Groq (Llama)'}
                </div>
                <div className="mt-0.5 text-xs opacity-80">
                  {item === 'gemini' ? 'Free tier in AI Studio' : 'Free tier in Groq Console'}
                </div>
              </button>
            ))}
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">API Key</span>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={provider === 'gemini' ? 'AIza...' : 'gsk_...'}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">Model ID</span>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Even with an empty key, AI Job Hunter runs its full deterministic ATS scorer, keyword
              extractor, bullet rewriter, and cold outreach generator offline in your browser.
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
