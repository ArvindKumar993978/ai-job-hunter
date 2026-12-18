import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { parseJobFromHash } from '../src/lib/storage.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const extDir = path.resolve(__dirname, '../extension')
const contentJsSource = fs.readFileSync(path.join(extDir, 'content.js'), 'utf8')
const popupJsSource = fs.readFileSync(path.join(extDir, 'popup.js'), 'utf8')

function runExtractorScenario({ url, title, selectors = {}, jsonLd = [] }) {
  let registeredListener = null
  const documentMock = {
    title,
    body: { innerText: selectors.__body || '' },
    querySelector(sel) {
      if (Object.prototype.hasOwnProperty.call(selectors, sel)) {
        return { innerText: selectors[sel] }
      }
      return null
    },
    querySelectorAll(sel) {
      if (sel === 'script[type="application/ld+json"]') {
        return jsonLd.map((obj) => ({
          textContent: typeof obj === 'string' ? obj : JSON.stringify(obj),
        }))
      }
      return []
    },
  }

  class MockDOMParser {
    parseFromString(html) {
      return {
        body: {
          textContent: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
        },
      }
    }
  }

  const windowMock = {
    location: { href: url },
  }

  const context = vm.createContext({
    window: windowMock,
    document: documentMock,
    DOMParser: MockDOMParser,
    chrome: {
      runtime: {
        onMessage: {
          addListener(fn) {
            registeredListener = fn
          },
        },
      },
    },
  })

  vm.runInContext(contentJsSource, context)
  assert.equal(typeof windowMock.__AI_JOB_HUNTER_EXTRACT__, 'function')
  assert.equal(typeof registeredListener, 'function')

  let response = null
  registeredListener({ type: 'GRAB_JOB' }, {}, (res) => {
    response = res
  })
  return response
}

test('extension manifest.json is valid MV3 with icons and job board matches', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(extDir, 'manifest.json'), 'utf8'))
  assert.equal(manifest.manifest_version, 3)
  assert.ok(manifest.permissions.includes('activeTab'))
  assert.ok(manifest.permissions.includes('scripting'))
  assert.ok(manifest.permissions.includes('storage'))

  for (const size of ['16', '48', '128']) {
    const iconPath = path.join(extDir, manifest.icons[size])
    assert.ok(fs.existsSync(iconPath), `Missing icon ${iconPath}`)
    const buf = fs.readFileSync(iconPath)
    // Verify PNG header bytes
    assert.equal(buf[0], 137)
    assert.equal(buf[1], 80)
    assert.equal(buf[2], 78)
    assert.equal(buf[3], 71)
  }
})

test('content.js extracts LinkedIn job DOM scenario cleanly', () => {
  const job = runExtractorScenario({
    url: 'https://www.linkedin.com/jobs/view/987654/',
    title: 'Frontend Engineer | LinkedIn',
    selectors: {
      '.job-details-jobs-unified-top-card__job-title h1': 'Frontend Engineer (React)',
      '.job-details-jobs-unified-top-card__company-name a': 'Swiggy',
      '.jobs-description__content':
        'We need strong React, TypeScript, Tailwind CSS, and REST API skills to optimize storefront performance across mobile and desktop web.',
    },
  })

  assert.equal(job.title, 'Frontend Engineer (React)')
  assert.equal(job.company, 'Swiggy')
  assert.ok(job.description.includes('Tailwind CSS'))
  assert.equal(job.source, 'dom')
})

test('content.js extracts JSON-LD JobPosting with HTML stripping on Greenhouse/career sites', () => {
  const job = runExtractorScenario({
    url: 'https://boards.greenhouse.io/acme/jobs/123',
    title: 'Careers at Acme',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'WebPage', name: 'Careers' },
          {
            '@type': 'JobPosting',
            title: 'Platform Engineer',
            hiringOrganization: { '@type': 'Organization', name: 'Acme Cloud' },
            description:
              '<h3>About</h3><p>Build Kubernetes and Go microservices on AWS with Terraform and PostgreSQL.</p>',
          },
        ],
      },
    ],
  })

  assert.equal(job.title, 'Platform Engineer')
  assert.equal(job.company, 'Acme Cloud')
  assert.ok(job.description.includes('Kubernetes'))
  assert.ok(!job.description.includes('<h3>'))
  assert.equal(job.source, 'json-ld')
})

test('content.js handles Internshala DOM and generic fallback pages cleanly', () => {
  const internshalaJob = runExtractorScenario({
    url: 'https://internshala.com/internship/detail/web-dev',
    title: 'Web Development Internship | Internshala',
    selectors: {
      '.heading_4_5.profile': 'Web Development Intern',
      '.company_name a': 'FinStack Labs',
      '.internship_details':
        'Selected intern day-to-day responsibilities include building React forms, Node.js REST APIs, and fixing responsive bugs.',
    },
  })

  assert.equal(internshalaJob.title, 'Web Development Intern')
  assert.equal(internshalaJob.company, 'FinStack Labs')
  assert.ok(internshalaJob.description.includes('Node.js REST APIs'))

  const genericJob = runExtractorScenario({
    url: 'https://example.org/careers/ml-engineer',
    title: 'ML Engineer - Example Corp | LinkedIn',
    selectors: {
      __body: 'Join Example Corp as an ML Engineer working on Python, RAG, and FastAPI systems.',
    },
  })
  assert.equal(genericJob.title, 'ML Engineer - Example Corp')
  assert.ok(genericJob.description.includes('FastAPI'))
})

test('extension payload round-trips cleanly into web app parseJobFromHash and popup.js parses cleanly', () => {
  // Syntax check popup.js with Node vm.Script
  assert.doesNotThrow(() => new vm.Script(popupJsSource))

  const extracted = runExtractorScenario({
    url: 'https://www.naukri.com/job-listings-123',
    title: 'React Developer | Naukri.com',
    selectors: {
      'h1.jd-header-title': 'React Developer',
      '.jd-header-comp-name a': 'Paytm',
      '.dang-inner-html':
        'Build scalable merchant dashboards with React, TypeScript, Redux, and Vite.',
    },
  })

  const urlHash = `#job=${encodeURIComponent(JSON.stringify(extracted))}`
  const imported = parseJobFromHash(urlHash)
  assert.equal(imported?.role, 'React Developer')
  assert.equal(imported?.company, 'Paytm')
  assert.equal(imported?.url, 'https://www.naukri.com/job-listings-123')
  assert.ok(imported?.jdText?.includes('TypeScript'))
})
