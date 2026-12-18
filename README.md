# AI Job Hunter ($0 Architecture MVP)

**AI Job Hunter** is a privacy-first, **$0 server-cost** job hunting toolkit combining a React/Vite web app and a Manifest V3 browser extension.

## Key Features

- **Instant Local ATS Engine (Zero API Key Required):**
  - Upload a PDF or TXT/MD resume (parsed 100% locally via `pdfjs-dist`).
  - Real-time ATS score (`0–100%`) broken down into Keywords (60%), Quantified Impact (25%), and Section Structure (15%).
  - Matched vs. missing skill chips + instant truthful bullet upgrades, Cold DM, employee referral note, short cover note, and 5 interview prep questions.
- **Optional Free AI Boost (BYO Key):**
  - Plug in a free Google Gemini (`gemini-2.5-flash`) or Groq (`llama-3.3-70b-versatile`) API key directly from the browser. Keys stay in `localStorage` only.
- **ATS Resume Builder & 1-Click PDF Export:**
  - Single-column A4 resume layout engineered to pass ATS parsers cleanly via `@media print`.
- **Local Application Tracker:**
  - Save analyzed roles and track status (`Saved`, `Applied`, `Interviewing`, `Offer`) + notes locally.
- **Companion Browser Extension (`extension/`):**
  - 1-click extraction of role title, company, URL, and job description on LinkedIn, Naukri, Internshala, Indeed, Wellfound, or any job board.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Load the Companion Extension (Chrome / Edge / Orbit Desktop)

1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the `extension/` folder.
4. Open any job page, click the extension icon, and hit **Grab Job & Tailor Resume**.

## Verification & Free Hosting

```bash
npm run typecheck
npm test
npm run build
```

Deploy the static `dist/` folder for **$0** on Vercel, Cloudflare Pages, Netlify, or GitHub Pages.
