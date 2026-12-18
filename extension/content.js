(function () {
  function firstText(selectors) {
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel)
        if (el && el.innerText && el.innerText.trim()) {
          return el.innerText.trim()
        }
      } catch {
        // Ignore invalid selector edge cases
      }
    }
    return ''
  }

  function stripHtml(html) {
    if (!html || typeof html !== 'string') return ''
    try {
      const doc = new DOMParser().parseFromString(html, 'text/html')
      return (doc.body && doc.body.textContent ? doc.body.textContent : '')
        .replace(/\r/g, '')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    } catch {
      return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    }
  }

  function cleanText(text) {
    return (text || '')
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }

  function findJobPostingNode(node) {
    if (!node || typeof node !== 'object') return null
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = findJobPostingNode(item)
        if (found) return found
      }
      return null
    }
    const type = node['@type']
    const isJob =
      type === 'JobPosting' || (Array.isArray(type) && type.includes('JobPosting'))
    if (isJob) return node
    if (Array.isArray(node['@graph'])) {
      return findJobPostingNode(node['@graph'])
    }
    return null
  }

  function extractFromJsonLd() {
    const scripts = document.querySelectorAll('script[type="application/ld+json"]')
    for (const script of scripts) {
      try {
        const parsed = JSON.parse(script.textContent || '')
        const posting = findJobPostingNode(parsed)
        if (!posting) continue
        const title = typeof posting.title === 'string' ? cleanText(posting.title) : ''
        let company = ''
        if (
          posting.hiringOrganization &&
          typeof posting.hiringOrganization === 'object' &&
          typeof posting.hiringOrganization.name === 'string'
        ) {
          company = cleanText(posting.hiringOrganization.name)
        }
        const rawDesc = typeof posting.description === 'string' ? posting.description : ''
        const description = rawDesc.includes('<') ? stripHtml(rawDesc) : cleanText(rawDesc)
        if (title || description) {
          return { title, company, description }
        }
      } catch {
        // Ignore malformed JSON-LD script blocks
      }
    }
    return null
  }

  function cleanTitleFallback(rawTitle) {
    return cleanText(rawTitle)
      .replace(/\s*[|\-–—]\s*(LinkedIn|Indeed|Naukri\.com|Glassdoor|Wellfound|Unstop).*$/i, '')
      .trim()
  }

  function extractJobData() {
    const ld = extractFromJsonLd()

    const domTitle = firstText([
      '.job-details-jobs-unified-top-card__job-title h1',
      '.jobs-unified-top-card__job-title',
      'h1.jd-header-title',
      '.heading_4_5.profile',
      'h1[data-testid="jobsearch-JobInfoHeader-title"]',
      'h1.app-title',
      '.posting-headline h2',
      'h1[data-automation-id="jobPostingHeader"]',
      'h1',
    ])

    const domCompany = firstText([
      '.job-details-jobs-unified-top-card__company-name a',
      '.job-details-jobs-unified-top-card__company-name',
      '.jobs-unified-top-card__company-name a',
      '.jd-header-comp-name a',
      '.company_name a',
      '[data-company-name="true"]',
      '[data-testid="inlineHeader-companyName"]',
      '.company-name',
      '.posting-categories .location',
    ])

    const domDescription = firstText([
      '.jobs-description__content',
      '.jobs-box__html-content',
      '#job-details',
      '.styles_JDC__dang-inner-html__h0K4t',
      '.dang-inner-html',
      '.internship_details',
      '#jobDescriptionText',
      '#content',
      '.posting-page .section-wrapper',
      '[data-automation-id="jobPostingDescription"]',
      'main',
      'article',
    ])

    const title = domTitle || (ld && ld.title) || cleanTitleFallback(document.title)
    const company = domCompany || (ld && ld.company) || ''
    const rawDescription =
      (domDescription && domDescription.length >= 120 ? domDescription : '') ||
      (ld && ld.description) ||
      domDescription ||
      (document.body ? document.body.innerText : '')

    return {
      title: cleanText(title).slice(0, 140),
      company: cleanText(company).slice(0, 120),
      url: window.location.href,
      description: cleanText(rawDescription).slice(0, 6000),
      source: ld && !domDescription ? 'json-ld' : 'dom',
    }
  }

  window.__AI_JOB_HUNTER_EXTRACT__ = extractJobData

  if (
    !window.__AI_JOB_HUNTER_LISTENER_READY__ &&
    typeof chrome !== 'undefined' &&
    chrome.runtime &&
    chrome.runtime.onMessage
  ) {
    window.__AI_JOB_HUNTER_LISTENER_READY__ = true
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message && message.type === 'GRAB_JOB') {
        sendResponse(extractJobData())
      }
    })
  }
})()
