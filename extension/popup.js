const DEFAULT_APP_URL = 'http://localhost:5173'
const appUrlInput = document.getElementById('appUrl')
const jobTitleInput = document.getElementById('jobTitle')
const jobCompanyInput = document.getElementById('jobCompany')
const jobDescInput = document.getElementById('jobDesc')
const jdStatsEl = document.getElementById('jdStats')
const warningBoxEl = document.getElementById('warningBox')
const sendBtn = document.getElementById('sendBtn')
const statusEl = document.getElementById('status')

let currentTabUrl = ''

function isRestrictedUrl(url) {
  if (!url) return true
  return /^(chrome|edge|about|devtools|view-source|chrome-extension):/i.test(url) ||
    /^https:\/\/chromewebstore\.google\.com/i.test(url) ||
    /^https:\/\/chrome\.google\.com\/webstore/i.test(url)
}

function showWarning(message) {
  warningBoxEl.textContent = message
  warningBoxEl.style.display = 'block'
}

function updateStats() {
  const words = jobDescInput.value.trim().split(/\s+/).filter(Boolean).length
  jdStatsEl.textContent = `${words} words`
}

jobDescInput.addEventListener('input', updateStats)

function populateForm(data) {
  if (!data) return
  if (data.title) jobTitleInput.value = data.title
  if (data.company) jobCompanyInput.value = data.company
  if (data.description) jobDescInput.value = data.description
  if (data.url) currentTabUrl = data.url
  updateStats()

  if (!data.description || data.description.trim().length < 40) {
    showWarning(
      'Could not detect a full job description on this page. You can paste it manually below before sending.'
    )
  }
}

async function grabFromTab(tab) {
  try {
    const direct = await chrome.tabs.sendMessage(tab.id, { type: 'GRAB_JOB' })
    if (direct) return direct
  } catch {
    // Content script not pre-loaded on this domain — inject content.js dynamically
  }

  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ['content.js'],
  })
  return await chrome.tabs.sendMessage(tab.id, { type: 'GRAB_JOB' })
}

async function init() {
  chrome.storage.local.get(['aiJobHunterUrl'], (res) => {
    appUrlInput.value = res.aiJobHunterUrl || DEFAULT_APP_URL
  })

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab || !tab.id) {
    showWarning('No active browser tab found. Paste a job description below or open a job listing.')
    return
  }

  currentTabUrl = tab.url || ''
  if (isRestrictedUrl(currentTabUrl)) {
    jobTitleInput.value = ''
    showWarning(
      'Browser internal pages cannot be scraped automatically. Open LinkedIn/Naukri/Indeed or paste the JD below.'
    )
    return
  }

  try {
    const grabbed = await grabFromTab(tab)
    populateForm(grabbed)
  } catch {
    populateForm({
      title: tab.title || '',
      company: '',
      url: currentTabUrl,
      description: '',
    })
    showWarning('Page restricted script access. Paste the job description below to analyze it.')
  }
}

sendBtn.addEventListener('click', async () => {
  const rawUrl = (appUrlInput.value || DEFAULT_APP_URL).trim().replace(/\/+$/, '')
  if (!/^https?:\/\/.+/i.test(rawUrl)) {
    statusEl.style.color = '#fb7185'
    statusEl.textContent = 'Enter a valid http:// or https:// AI Job Hunter URL.'
    return
  }

  chrome.storage.local.set({ aiJobHunterUrl: rawUrl })

  const payload = {
    title: jobTitleInput.value.trim() || 'Target Role',
    company: jobCompanyInput.value.trim(),
    url: currentTabUrl,
    description: jobDescInput.value.trim().slice(0, 6000),
  }

  const target = `${rawUrl}/#job=${encodeURIComponent(JSON.stringify(payload))}`

  try {
    const existingTabs = await chrome.tabs.query({ url: `${rawUrl}/*` })
    if (existingTabs && existingTabs.length > 0 && existingTabs[0].id) {
      const targetTab = existingTabs[0]
      await chrome.tabs.update(targetTab.id, { url: target, active: true })
      if (targetTab.windowId) {
        await chrome.windows.update(targetTab.windowId, { focused: true })
      }
      statusEl.style.color = '#34d399'
      statusEl.textContent = 'Updated open AI Job Hunter tab!'
      return
    }
  } catch {
    // Fall back to creating a fresh tab cleanly
  }

  await chrome.tabs.create({ url: target })
  statusEl.style.color = '#34d399'
  statusEl.textContent = 'Opened in AI Job Hunter!'
})

init()
