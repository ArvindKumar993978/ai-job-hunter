import type {
  AiProvider,
  AiProviderConfig,
  AtsAuditResult,
  InterviewQuestion,
  ResumeProfile,
  TailoredOutput,
} from '../types'

export const DEFAULT_MODELS: Record<AiProvider, string> = {
  gemini: 'gemini-2.5-flash',
  groq: 'llama-3.3-70b-versatile',
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  const firstBrace = cleaned.indexOf('{')
  const lastBrace = cleaned.lastIndexOf('}')
  if (firstBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Model response did not contain a valid JSON object.')
  }

  return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>
}

function normalizeTailoredOutput(
  parsed: Record<string, unknown>,
  source: AiProvider,
  fallbackBullets: string[],
): TailoredOutput {
  const tailoredSummary =
    typeof parsed.tailoredSummary === 'string' && parsed.tailoredSummary.trim()
      ? parsed.tailoredSummary.trim()
      : 'Tailored summary unavailable.'

  const rawUpgrades = Array.isArray(parsed.bulletUpgrades) ? parsed.bulletUpgrades : []
  const bulletUpgrades = rawUpgrades
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      original:
        typeof item.original === 'string' && item.original.trim()
          ? item.original.trim()
          : fallbackBullets[idx] ?? 'Existing bullet',
      improved:
        typeof item.improved === 'string' && item.improved.trim()
          ? item.improved.trim()
          : fallbackBullets[idx] ?? '',
    }))
    .filter((item) => item.improved.length > 0)
    .slice(0, 6)

  const rawQuestions = Array.isArray(parsed.interviewQuestions) ? parsed.interviewQuestions : []
  const interviewQuestions: InterviewQuestion[] = rawQuestions
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      question: typeof item.question === 'string' ? item.question.trim() : '',
      angle: typeof item.angle === 'string' ? item.angle.trim() : 'Highlight concrete impact.',
    }))
    .filter((q) => q.question.length > 0)
    .slice(0, 6)

  return {
    source,
    tailoredSummary,
    bulletUpgrades,
    coldDm:
      typeof parsed.coldDm === 'string' && parsed.coldDm.trim()
        ? parsed.coldDm.trim()
        : 'Hi, I recently applied and would love to connect regarding the role.',
    referralMessage:
      typeof parsed.referralMessage === 'string' && parsed.referralMessage.trim()
        ? parsed.referralMessage.trim()
        : 'Hi, I am interested in this role and noticed your work on the team. Would you be open to sharing advice or referring me?',
    coverNote:
      typeof parsed.coverNote === 'string' && parsed.coverNote.trim()
        ? parsed.coverNote.trim()
        : tailoredSummary,
    interviewQuestions,
  }
}

function buildPrompts(
  profile: ResumeProfile,
  role: string,
  company: string,
  jdText: string,
  audit: AtsAuditResult,
) {
  const systemPrompt = [
    'You are an honest, precision ATS career coach.',
    'STRICT RULE: NEVER fabricate employers, job titles, degrees, certifications, or fake metrics.',
    'Only reframe, sharpen, and truthfully highlight the candidate profile and skills provided.',
    'If a target keyword is missing from the candidate profile, do NOT claim the candidate has it unless clearly supported.',
    'Respond ONLY with raw JSON matching the exact schema requested.',
  ].join(' ')

  const userPrompt = JSON.stringify(
    {
      task: 'Tailor candidate materials for the target job description without inventing experience.',
      targetRole: role || 'Target Role',
      targetCompany: company || 'Target Company',
      atsAudit: {
        score: audit.score,
        matchedKeywords: audit.matchedKeywords,
        missingKeywords: audit.missingKeywords.slice(0, 10),
      },
      candidateProfile: {
        fullName: profile.fullName,
        headline: profile.headline,
        summary: profile.summary,
        skills: profile.skills,
        bullets: profile.bullets.slice(0, 8),
        education: profile.education,
      },
      jobDescription: jdText.slice(0, 4500),
      requiredJsonSchema: {
        tailoredSummary: '2-3 crisp sentences aligned with the role using only true candidate facts',
        bulletUpgrades: [
          {
            original: 'exact original bullet from candidateProfile.bullets',
            improved: 'sharper action-verb rewrite keeping facts truthful (use [add %] placeholder if metric is unknown)',
          },
        ],
        coldDm: 'under 80 words personalized hiring manager DM',
        referralMessage: 'under 75 words polite peer referral message',
        coverNote: '120-160 word concise cover note',
        interviewQuestions: [
          {
            question: 'realistic role-specific interview question',
            angle: 'short coaching tip grounded in the candidate profile',
          },
        ],
      },
    },
    null,
    2,
  )

  return { systemPrompt, userPrompt }
}

export async function generateAiTailoredOutput(
  config: AiProviderConfig,
  profile: ResumeProfile,
  role: string,
  company: string,
  jdText: string,
  audit: AtsAuditResult,
): Promise<TailoredOutput> {
  const apiKey = config.apiKey.trim()
  if (!apiKey) {
    throw new Error('Please add an API key in AI Settings first, or use Instant Local Mode.')
  }

  const model = config.model.trim() || DEFAULT_MODELS[config.provider]
  const { systemPrompt, userPrompt } = buildPrompts(profile, role, company, jdText, audit)

  if (config.provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent?key=${encodeURIComponent(apiKey)}`

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: 'application/json',
        },
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 220)}`)
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text) {
      throw new Error('Gemini returned an empty response.')
    }

    return normalizeTailoredOutput(extractJsonObject(text), 'gemini', profile.bullets)
  }

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`Groq API error (${response.status}): ${errText.slice(0, 220)}`)
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const text = data.choices?.[0]?.message?.content
  if (!text) {
    throw new Error('Groq returned an empty response.')
  }

  return normalizeTailoredOutput(extractJsonObject(text), 'groq', profile.bullets)
}
