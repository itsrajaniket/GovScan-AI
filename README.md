# 🛰️ GovScan AI

<div align="center">

![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-68a063?style=for-the-badge&logo=node.js&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google_Gemini-3.5_Flash_/_3.8_Flash-4285F4?style=for-the-badge&logo=google&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-sql.js_WASM_1.11.0-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![Telegram](https://img.shields.io/badge/Telegram_Bot-Direct_HTTP_API-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)
![SheetJS](https://img.shields.io/badge/SheetJS-xlsx_0.18.5-107C41?style=for-the-badge&logo=microsoftexcel&logoColor=white)
![Platform](https://img.shields.io/badge/Platform-Windows_11_/_Cross--Platform-0078D6?style=for-the-badge&logo=windows&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)

<p align="center">
  Autonomous, local-first intelligence radar that discovers Indian government and PSU job notifications, evaluates eligibility clause-by-clause via Google Gemini, and delivers actionable alerts to Telegram, Excel, and an interactive dashboard
</p>

</div>

---

## Table of contents

- [1. Header and badges](#1-header-and-badges)
- [2. Table of contents](#2-table-of-contents)
- [3. Project overview](#3-project-overview)
- [4. Live demo and visuals](#4-live-demo-and-visuals)
- [5. Tech stack and choices](#5-tech-stack-and-choices)
- [6. Core features](#6-core-features)
- [7. Architecture and project structure](#7-architecture-and-project-structure)
- [8. State management and data flow](#8-state-management-and-data-flow)
- [9. API reference](#9-api-reference)
- [10. Browser APIs and technical highlights](#10-browser-apis-and-technical-highlights)
- [11. Getting started](#11-getting-started)
- [12. Scripts reference](#12-scripts-reference)
- [13. Configuration and customization](#13-configuration-and-customization)
- [14. Known limitations and troubleshooting](#14-known-limitations-and-troubleshooting)
- [15. Security and privacy](#15-security-and-privacy)
- [16. Roadmap](#16-roadmap)
- [17. Contributing](#17-contributing)
- [18. License](#18-license)

---

## 3. Project overview

GovScan AI is an automated, single-user job discovery and eligibility radar running locally on Node.js. It autonomously monitors Indian central government career portals, premier research institutions (such as ISRO, CDAC, and DRDO), and recruitment indexers, downloads primary recruitment notices (PDF, HTML, DOCX), and parses their textual content. The extracted requirements are evaluated against the candidate's exact academic profile, demographic category, and age cutoff dates using Google Gemini, storing structured vacancies into an embedded SQLite database and dispatching actionable alerts and reports.

Navigating government employment in India presents severe logistical challenges for candidates. Recruitment portals publish multi-page PDFs (typically 20 to 60 pages) with dense eligibility matrices, convoluted educational equivalence clauses, category-specific age relaxations, and strict closing deadlines. Aggregator websites list hundreds of daily advertisements, but over 95% do not match a candidate's specific background, creating notification fatigue. Missing an application window often delays a candidate's opportunity by an entire year.

The system is configured for a candidate holding an M.Sc in Electronics & Communication, B.Sc (Hons) in Physics, an online MCA in progress, a central OBC-NCL certificate with Bihar domicile, and zero prior corporate experience (freshers-eligible).

***GovScan AI replaces hours of daily manual notification scouring with an autonomous zero-cost radar that evaluates complex government recruitment PDFs against your exact qualifications and alerts you only when you are genuinely eligible.***

---

## 4. Live demo and visuals

- **Live web dashboard:** Hosted online at `https://itsrajaniket.github.io/GovScan-AI/` (served via GitHub Pages from `/docs`).
- **Local offline dashboard:** Generated at `data/dashboard.html` and viewable in any browser without an active web server (`npm run dashboard -- --open`).
- **Telegram channel delivery:** Direct dispatch of real-time alerts and daily `.xlsx` documents to the configured Telegram bot.

<!-- Note: Replace the screenshot placeholders below with production captures from the client UI. -->
![2-Column Executive Grid Dashboard](./screenshots/dashboard_grid_view.png)
*Figure 1: Standalone mission control dashboard displaying 2-column card grid, spec pads, and portal distribution pills.*

![Candidate Match Visualizer and Spec Pad](./screenshots/candidate_match_spec_pad.png)
*Figure 2: Candidate match visualizer detailing degree verification, age cutoff evaluation, and official clause quotation.*

![Urgent Deadline Timeline](./screenshots/deadline_timeline.png)
*Figure 3: Deadline timeline grouping active vacancies chronologically by closing urgency.*

![Actionable Mobile Telegram Alert](./screenshots/telegram_actionable_alert.png)
*Figure 4: Mobile Telegram notification showing post details, countdown urgency, and one-click apply links.*

![Categorized Multi-Tab Excel Workbook](./screenshots/excel_multitab_report.png)
*Figure 5: Generated multi-tab Excel spreadsheet grouping jobs across 4 dedicated operational worksheets.*

![Interactive Discovered Portal Filter](./screenshots/portal_filter_breakdown.png)
*Figure 6: Interactive portal breakdown pills isolating opportunities discovered across ISRO, CDAC, BEL, and indexers.*

---

## 5. Tech stack and choices

### Core runtime & environment

| Technology | Version | Purpose | Why chosen over alternatives |
| :--- | :--- | :--- | :--- |
| **Node.js** | `>=20.0.0` | Primary runtime environment | Built-in ES module support, native `fetch` / `FormData` / `Blob` implementation, and robust asynchronous child process orchestration. |
| **JavaScript (ES Modules)** | ES2024 | Application language | Avoids TypeScript compilation overhead and build configuration steps on the client machine while maintaining fast execution and clean native module syntax. |

### Storage & database

| Technology | Version | Purpose | Why chosen over alternatives |
| :--- | :--- | :--- | :--- |
| **sql.js** | `^1.11.0` | Embedded SQLite database engine | Pure WebAssembly port of SQLite. Selected over `better-sqlite3` because it runs without requiring native C++ build tools (`node-gyp` / MSVC Build Tools) on Windows. |
| **xlsx** | `^0.18.5` | Multi-tab spreadsheet generation | Generates native binary `.xlsx` files with customized column formatting and sheet schemas without requiring external desktop software like Microsoft Excel. |

### AI & document parsing

| Technology | Version | Purpose | Why chosen over alternatives |
| :--- | :--- | :--- | :--- |
| **@google/generative-ai** | `^0.24.0` | AI eligibility evaluation client | Provides official client bindings for Google Gemini API models, featuring structured prompt inputs, system instruction configuration, and token telemetry. |
| **pdf-parse** | `^1.1.1` | Local PDF text extraction | Fast text extraction from clean digital government PDF notices; reduces Gemini API token usage by up to 90% compared to transmitting multi-megabyte base64 PDF buffers. |
| **mammoth** | `^1.8.0` | DOCX document text extraction | Extracts clean raw text from legacy Microsoft Word `.docx` notices commonly published by older university boards and regional PSUs. |
| **cheerio** | `^1.0.0` | Server-side HTML traversal and parsing | Lightweight jQuery-like DOM parser for scraping career portal tables, extracting direct PDF anchors, and resolving relative notice paths. |

### Networking & integration

| Technology | Version | Purpose | Why chosen over alternatives |
| :--- | :--- | :--- | :--- |
| **node-fetch** | `^3.3.0` | Outbound HTTP requests & binary downloads | Handles streaming binary file downloads for multi-megabyte PDFs and multi-part FormData dispatch to Telegram Bot API. |
| **dotenv** | `^16.4.0` | Environment variable management | Loads local `.env` configuration securely without polluting system-wide environment variables. |

### Architecture philosophy

GovScan AI adheres to a local-first, zero-infrastructure architecture:
1. **Zero Recurring Server Costs:** The system operates completely within free-tier allowances (Google Gemini AI Studio free tier, Telegram Bot API, and GitHub Pages).
2. **Defense-in-Depth Pre-Filtering:** Network-heavy PDF downloads and LLM tokens are protected by multi-stage heuristics (domain verification, non-job keyword rejection, and dynamic historical year cutoffs).
3. **Resilience & Idempotence:** All database operations utilize SHA-256 document hashing and composite natural keys (`organisation`, `advertisement_no`, `post_name`) to prevent duplicate AI evaluations.

---

## 6. Core features

### Multi-source discovery & portal scraping

- **Portal Page Watchers (CSS Hashing + Bottom-Up Tables)** ⭐
  - *Technical:* Strips navigation/header/footer/menu chrome with `cheerio`, computes SHA-256 hashes of clean content containers, deduplicates identical URLs (`View` / `Download`), and supports bottom-up ordered tables (`reverse_anchors`, used for SEBI). Monitors 17 enabled portals across science/PSUs (`ISRO, DRDO, CDAC, NIELIT, ECIL, BARC, SAMEER, BEL, CSIR-CEERI, BIS, BHEL`) and financial/banking regulators (`SEBI, PFRDA, NPS Trust, NHB, EXIM Bank, IBPS`).
  - *User Experience:* Automatically detects new recruitment circulars across both scientific/PSU and financial/regulatory portals only when genuine content updates occur.
  - *Implementation:* `src/core/watcher.js`, `config/sources.json`
- **Google Alerts RSS Radar (7 Active Feeds)** 🆕
  - *Technical:* Parses Atom/RSS feeds via `src/core/rss.js`, unwraps Google redirect URLs (`unwrapGoogleUrl`), checks approved `.gov.in` / `.org.in` / `.bank.in` / regulator domains, and filters notices. Runs 7 active feeds covering Regulatory Grade A/B (`RBI, NABARD, SEBI, PFRDA, IRDAI, IFSCA, NPS`), DFI/Insurance/FCI/SSC, Tech/CSIR, Direct Gov PDFs, and hidden `"Post Graduate degree in Electronics & Communication"` IT clauses.
  - *User Experience:* Defeats Akamai/WAF timeouts and SPA blockers (on sites like RBI, NABARD, IRDAI, IFSCA, FCI) using Google's search index for ₹0.
  - *Implementation:* `src/core/rss.js`, `config/sources.json`
- **Dynamic Year Cutoff, Stub Gate & Depth Limiter** 🆕
  - *Technical:* Rejects notices with explicit calendar years older than `currentYear - 1` (e.g., `< 2025` in 2026), blocks empty JS registration portals (`cdn.digialm.com`, `/eforms/`), syllabi (`/syllabus/`), press notes, selection lists (`list of selected`, `candidates selected`, `information handout`), shortlists, and tentative calendars via `verifyNoticeCandidate()`, and caps watcher traversal to top 25 unique items per page.
  - *User Experience:* Stops ancient archive circulars (2012–2023), exam syllabi, and blank login portals from cluttering the dashboard or spending API quotas.
  - *Implementation:* `src/core/verify.js`, `src/core/watcher.js`
- **Sarkari Result & Aggregator Feed Indexer** 🆕
  - *Technical:* Scrapes latest listings (`limit: 25` on Sarkari Result & FreeJobAlert, `15` on IndGovtJobs) including regulatory/banking keywords (`RBI, NABARD, PFRDA, SEBI, IRDAI, IFSCA, NPS, FCI, SIDBI, NHB, EXIM, ECGC, LIC, NIACL, IBPS, SSC`), traverses intermediate summary pages, and uses `pickPreferredNoticeUrl()` to prioritize direct `.gov.in` / `.bank.in` `.pdf` files over HTML link banners.
  - *User Experience:* Casts a wide net across state PSCs, banking/insurance bodies, FCI, and central boards while resolving official primary recruitment PDFs.
  - *Implementation:* `src/core/sarkari-result.js`, `src/core/aggregators.js`, `src/core/verify.js`

### Document processing & text extraction

- **Adaptive Multi-Format Extractor & 1-Hop PDF Resolver** ⭐
  - *Technical:* Inspects magic bytes and MIME headers (`detectMagicFormat`) to classify PDF, JPEG/PNG poster images (`image/jpeg`, `image/png`), DOCX (`mammoth`), and HTML (`cheerio` with nav/footer stripping). Attaches TLS agents strictly for `https://` requests (`http://` URLs download cleanly), follows 1-hop embedded `.pdf` links (`embeddedPdfUrl`), and drops empty JS portal shells (`< 250` chars) prior to AI calls.
  - *User Experience:* Seamlessly reads digital PDFs, scanned/image advertisements, Word notices, and HTML notice pages without false protocol or 400 errors.
  - *Implementation:* `src/core/pdf-handler.js`, `src/cli/discover.js`
- **Document Hash Deduplication & Null-Safe Storage**
  - *Technical:* Generates SHA-256 hashes of downloaded buffers prior to disk persistence, checks SQLite `jobs.pdf_hash`, and coerces optional schema bindings (`?? null`) in `upsertJob()`.
  - *User Experience:* Eliminates duplicate evaluations across mirrored sub-domains and prevents SQLite crashes if Gemini omits optional fields.
  - *Implementation:* `src/core/pdf-handler.js`, `src/core/database.js`

### AI-driven eligibility verification

- **Versioned Precision Eligibility Evaluator (`prompt_v2.txt`)** ⭐
  - *Technical:* Combines extracted notice text with `config/profile.json` and active prompt (`config/prompt_v2.txt`, hot-swappable via `config/settings.json` with legacy `config/prompt.txt` preserved). Strictly separates Bachelor's vs Master's matching (`B.Sc Physics 63.13%` vs `M.Sc E&C 78.88%`), accepts PG in `Electronics & Communication` directly, routes PG in generic `Electronics` (when E&C/equivalence isn't named) to `Manual Review`, rejects `PG in Physics only` (`Not Eligible`), verifies marks %, age, experience, and mandatory GATE/B.Ed before marking `Eligible`, and respects `open_to_other_state_ur`.
  - *User Experience:* Prevents false positives on M.Sc Physics posts while accurately surfacing bank/regulatory IT posts whose PDFs accept PG in Electronics & Communication alongside B.Tech.
  - *Implementation:* `src/core/gemini.js`, `src/core/config.js`, `config/prompt_v2.txt`, `config/prompt.txt`
- **Daily Rate Limiting & Safety Counter** 🆕
  - *Technical:* Enforces a local safety threshold (`GEMINI_DAILY_LIMIT=1400`, below the 1500 free-tier limit) tracked via atomic writes to `data/.api_counter.json`.
  - *User Experience:* Prevents sudden 429 quota exhaustion; pauses discovery gracefully when the daily limit is reached and resumes on the next calendar day.
  - *Implementation:* `src/core/gemini.js`
- **Strict Disqualification Enforcement**
  - *Technical:* Demotes any opportunity where `candidateAge > max_age_for_my_category` or where mandatory technical trades (ITI/Diploma) are required to Tier 4 (Not Eligible), overriding loose keyword matches.
  - *User Experience:* Guarantees that posts where you have exceeded the category age cutoff never appear on your active dashboard.
  - *Implementation:* `src/core/schema.js`, `src/cli/discover.js`

### Storage, reporting & presentation

- **2-Column Responsive Executive Dashboard** 🆕
  - *Technical:* Generates a self-contained static HTML file (`data/dashboard.html` / `docs/index.html`) featuring CSS grid auto-fill layout, 3-way view switcher (`Grid (2-Col)`, `Full Width`, `Timeline`), real-time reactive JS search, and `localStorage`-persisted card tracking (`☑️ Mark Applied` / `🙈 Dismiss` with `🙈 Show Dismissed` drawer toggle).
  - *User Experience:* Scans opportunities in under 3 seconds with a compact Spec Pad (Deadline, Pay, Posts, Fee), formatted warning tags, clean fee tooltips, and one-click application/dismiss tracking on both desktop and GitHub Pages.
  - *Implementation:* `src/cli/dashboard.js`
- **Categorized 4-Tab Excel Workbook** ⭐
  - *Technical:* Compiles SQLite records into an Excel binary workbook with custom column widths, text wrap, and auto-filters across 4 dedicated sheets (`1_Ready_To_Apply`, `2_Manual_Review`, `3_Expired_Deadlines`, `4_All_Jobs_Archive`).
  - *User Experience:* Provides a portable, structured spreadsheet suitable for offline tracking and deep qualification comparison.
  - *Implementation:* `src/cli/export-excel.js`
- **Targeted Telegram Alerts & Excel Dispatch**
  - *Technical:* Dispatches HTML-formatted Telegram messages for Tier 1/2 vacancies with countdown badges, official PDF links, and application portal URLs. Silences Tier 4 (Not Eligible) items. Also sends a 1st-of-month forecast digest of upcoming `exam_calendar` entries via `sendCalendarForecastAlert`.
  - *User Experience:* Delivers instantaneous push notifications directly to your phone when genuine opportunities are detected, followed by the daily `.xlsx` document and monthly exam calendar previews.
  - *Implementation:* `src/core/telegram.js`, `src/cli/reminders.js`
- **Annual Exam Calendar & Forecast Roadmap** 🆕
  - *Technical:* Parses multi-exam annual calendars (UPSC, SSC, State PSCs, IBPS) from a URL or local PDF via `config/calendar_prompt.txt` into an isolated `exam_calendar` SQLite table, strictly separated from live open `jobs`. Renders chronological forecast cards under the dedicated `📅 Exam Roadmap` tab in `src/cli/dashboard.js`.
  - *User Experience:* Track profile-relevant upcoming exams all year round in clean English cards without polluting `Ready to Apply` or `Manual Review` queues.
  - *Implementation:* `src/cli/calendar.js`, `config/calendar_prompt.txt`, `src/core/database.js`, `src/cli/dashboard.js`

### Master daily automation & Git sync

- **End-to-End Autonomous Pipeline (`daily-run.js`)** ⭐
  - *Technical:* Verifies DNS/network readiness (`waitForNetwork` with retries for laptop wake-ups), runs enabled-only source health audits (`config/sources.json`), executes discovery, regenerates the dashboard and Excel workbook, dispatches Telegram updates, and triggers automated Git sync.
  - *User Experience:* Runs completely unattended via Windows Task Scheduler every morning at 08:30 AM without failing on brief Wi-Fi reconnect delays or disabled portals.
  - *Implementation:* `src/cli/daily-run.js`, `scripts/setup-task-scheduler.ps1`
- **Automated Daily GitHub Pages Sync** 🆕
  - *Technical:* Inspects `git status --porcelain docs/`, stages changes, commits with an automated timestamp message, and pushes to `origin/main`.
  - *User Experience:* Keeps your public web dashboard up to date without requiring manual terminal commands.
  - *Implementation:* `src/cli/daily-run.js` (Step 5)

---

## 7. Architecture and project structure

### 7a. High-level architecture

GovScan AI operates as a sequential, multi-stage processing pipeline built on Node.js and SQLite. Discovery ingestors collect candidate notice URLs, verify official domains, and pass filtered documents through local text extractors. Extracted texts are evaluated against a structured JSON candidate profile by Google Gemini, storing normalized results in an embedded SQLite database that feeds the Telegram alerting engine, Excel reporting module, and static HTML dashboard.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        DISCOVERY INGESTION                             │
│   17 Portals (ISRO, SEBI, PFRDA...) + 7 Google Alerts RSS + Aggregators │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        VERIFICATION GATE                               │
│    Official Domain Check (.gov.in) + Non-Job Heuristics (Tenders/Results)│
│    Dynamic Historical Year Cutoff (< CurrentYear - 1)                  │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                     TEXT EXTRACTION & DEDUP                            │
│    pdf-parse (PDF) / mammoth (DOCX) / cheerio (HTML)                   │
│    SHA-256 Buffer Deduplication Check                                  │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                     GEMINI ELIGIBILITY AUDIT                           │
│    Google Gemini API (Structured JSON Schema Evaluation)               │
│    Profile: Degree (M.Sc / B.Sc) + OBC-NCL Age Cutoff + Experience     │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                       STORAGE & DISPATCH                               │
│    1. SQLite Database (sql.js WASM Persistence)                        │
│    2. Interactive 2-Col Dashboard (data/dashboard.html & docs/)        │
│    3. Multi-Tab Excel Workbook (data/exports/*.xlsx)                   │
│    4. Mobile Telegram Bot Alerts & Daily Document Dispatch            │
│    5. Automated Daily Git Push to GitHub Pages                         │
└────────────────────────────────────────────────────────────────────────┘
```

### 7b. Project structure

```text
GovScan AI/
├── .env.example                       # Environment template with configuration instructions
├── .gitignore                          # Git ignore rules for node_modules, data, and logs
├── DECISIONS.md                        # Architectural decision log (D001–D018)
├── NEEDS_FROM_USER.md                  # Project setup prerequisites and verification steps
├── package.json                        # Project metadata, dependencies, and CLI script commands
├── README.md                           # Master production-grade project documentation
├── STATE.md                            # Operational state, task tracking, and milestone log
│
├── config/                             # User profiles, system prompts, and source definitions
│   ├── calendar_prompt.txt             # Dedicated Gemini prompt for parsing annual exam calendars
│   ├── profile.json                    # Candidate academic, demographic, and preference profile
│   ├── prompt.txt                      # Original baseline Gemini prompt (preserved for rollback)
│   ├── prompt_v2.txt                   # Active high-precision Gemini eligibility prompt
│   ├── settings.json                   # Pipeline thresholds, active prompt selector, and alert rules
│   └── sources.json                    # Career portal watchers and aggregator feed configurations
│
├── data/                               # Local storage and persistent database assets
│   ├── .api_counter.json               # Atomic daily Gemini API call tracking file
│   ├── dashboard.html                  # Generated local interactive HTML mission control
│   ├── govscan.sqlite                  # Embedded SQLite database (binary storage via sql.js)
│   ├── exports/                        # Generated CSV and multi-tab Excel reports
│   └── notices/                        # Downloaded PDF, DOCX, and HTML primary notices
│
├── docs/                               # Web deployment directory for GitHub Pages
│   └── index.html                      # Synchronized public mirror of data/dashboard.html
│
├── logs/                               # Daily execution logs captured from daily-run.js
│
├── scripts/                            # Operational, setup, and diagnostics utility scripts
│   ├── audit-system.js                 # Database integrity, row counts, and asset size auditor
│   ├── get-telegram-chat-id.js         # Telegram bot helper to retrieve numeric user chat ID
│   ├── inspect-isro.js                 # Diagnostics script testing ISRO portal DOM anchors
│   ├── probe-sarkari.js                # Diagnostics script probing Sarkari Result portal tables
│   ├── setup-task-scheduler.bat        # Windows Task Scheduler batch installer wrapper
│   └── setup-task-scheduler.ps1        # PowerShell script creating GovScanAI_DailyRun task
│
└── src/                                # Application source code
    ├── cli/                            # Command-line interface entry points
    │   ├── add.js                      # CLI command: manually evaluate a notice URL or file
    │   ├── calendar.js                 # CLI command: parse & list annual exam calendars into exam_calendar
    │   ├── check.js                    # CLI command: run eligibility check on local document
    │   ├── daily-run.js                # 🌟 Master automated runner: daily execution pipeline
    │   ├── dashboard.js                # CLI command: generate interactive HTML mission control
    │   ├── discover.js                 # CLI command: discovery engine scanning portals & feeds
    │   ├── export-csv.js               # CLI command: export database to CSV spreadsheet
    │   ├── export-excel.js             # CLI command: export database to 4-tab Excel workbook
    │   ├── reminders.js                # CLI command: scan deadlines and trigger Telegram alerts
    │   ├── verify-dates.js             # CLI command: validate ISO date normalization in SQLite
    │   └── verify-eligibility.js       # CLI command: audit stored eligibility tiers
    │
    └── core/                           # Shared core services, parsers, and utilities
        ├── aggregators.js              # Multi-portal indexer scrapers (FreeJobAlert, IndGovtJobs)
        ├── calendar-parser.js          # Shared Gemini exam calendar detector, JSON parser & upserter
        ├── config.js                   # Configuration loader validating paths and env variables
        ├── database.js                 # SQLite engine via sql.js (schema, queries, upserts)
        ├── gemini.js                   # Google Gemini API client and rate limit safety counter
        ├── pdf-handler.js              # Document fetcher, text extraction, and buffer hasher
        ├── rss.js                      # RSS feed fetcher and keyword filter
        ├── sarkari-result.js           # Scraper resolving official notifications from Sarkari Result
        ├── schema.js                   # Output parser validating Gemini JSON against schema
        ├── telegram.js                 # Telegram Bot API client for alerts and document uploads
        ├── verify.js                   # Domain validator, non-job keyword filter, and year gate
        └── watcher.js                  # Career portal page watcher with CSS hash change detection
```

### 7c. Directory and file reference

- `📁 config/`: Contains all declarative configurations. Modifying files here customizes behavior without changing code.
  - `📄 config/calendar_prompt.txt`: Dedicated Gemini prompt extracting Tier 1–3 relevant exams from annual calendar PDFs/pages into English JSON.
  - `📄 config/profile.json`: Defines candidate degrees, percentage/CGPA, passing year, category, domicile, and matching preferences.
  - `📄 config/prompt_v2.txt`: Active precision Gemini prompt separating hard disqualifiers, online-vs-regular degrees, and stub notices.
  - `📄 config/prompt.txt`: Preserved original baseline Gemini prompt for instant 1-line rollback.
  - `📄 config/settings.json`: Operational settings including `prompt_file`, official domain suffixes, non-job keywords, and alert thresholds.
  - `📄 config/sources.json`: Active recruitment URLs, CSS selectors, and aggregator endpoints.
- `📁 data/`: The local persistent state store.
  - `📄 data/govscan.sqlite`: Pure WebAssembly SQLite database holding all discovered vacancies and evaluation results.
  - `📄 data/dashboard.html`: The generated standalone HTML file providing the offline interactive UI.
  - `📄 data/.api_counter.json`: Tracks date and daily API request counts to prevent quota exhaustion.
  - `📁 data/exports/`: Stores dated `.csv` and multi-tab `.xlsx` workbooks generated by the export scripts.
  - `📁 data/notices/`: Stores downloaded raw recruitment documents named by date, domain, and file path.
- `📁 docs/`: Web deployment mirror.
  - `📄 docs/index.html`: Automatically synchronized with `data/dashboard.html` for GitHub Pages hosting.
- `📁 logs/`: Contains timestamped daily execution logs (`daily_YYYY-MM-DD.log`) capturing full console output.
- `📁 scripts/`: Maintenance, setup, and diagnostics tools.
  - `📄 scripts/audit-system.js`: Audits SQLite database integrity (`PRAGMA integrity_check`), table counts, and disk usage.
  - `📄 scripts/setup-task-scheduler.ps1`: Registers the automated Windows background task running daily at 08:30 AM.
- `📁 src/cli/`: Command-line interface drivers mapped directly to `npm run` scripts.
- `📁 src/core/`: Reusable, modular engines handling network I/O, database interactions, parsing, and LLM communication.

### 7d. Critical file deep dives

#### 1. `src/cli/daily-run.js` (Master Pipeline Orchestrator)
- **Problem Solved:** Orchestrates all maintenance, discovery, reporting, alerting, and deployment tasks into an unattended daily workflow.
- **Key Exports / Execution Flow:**
  - `runScript(scriptPath)`: Executes child CLI scripts sequentially while streaming logs to `logs/daily_YYYY-MM-DD.log`.
  - Executes Step 1 (Deadlines & Reminders via `reminders.js`), Step 2 (Source Health Check), Step 3 (Discovery Engine via `discover.js`), Step 4 (Dashboard & Multi-Tab Excel generation via `dashboard.js` and `export-excel.js`), and Step 5 (Automated daily Git sync to GitHub Pages).
- **Connections:** Calls all CLI entry points, interfaces directly with `src/core/telegram.js` for emergency error alerts, and synchronizes `docs/index.html`.

#### 2. `src/cli/discover.js` (Discovery Engine)
- **Problem Solved:** Iterates over enabled portal watchers, RSS feeds, and aggregators, applying multi-level filters before downloading documents and calling Gemini.
- **Key Functions:**
  - `main()`: Orchestrates page checks, RSS retrieval, aggregator scraping, deduplication, text extraction, and database persistence.
- **Connections:** Imports `src/core/watcher.js`, `src/core/rss.js`, `src/core/aggregators.js`, `src/core/pdf-handler.js`, `src/core/gemini.js`, `src/core/database.js`, and `src/core/telegram.js`.

#### 3. `src/core/database.js` (Embedded SQLite Persistence)
- **Problem Solved:** Provides ACID-compliant, zero-dependency embedded database storage on Windows using WebAssembly without requiring MSVC Build Tools.
- **Key Functions:**
  - `getDB()`: Initializes `sql.js` and loads `data/govscan.sqlite` into memory, creating tables if not present.
  - `saveDB()`: Serializes in-memory SQLite state to the binary file on disk.
  - `upsertJob(job)`: Deduplicates records by `(organisation, advertisement_no, post_name)` and inserts or updates vacancies.
  - `normalizeDateToISO(dateStr)` / `formatDateToDisplay(isoStr)`: Converts diverse Indian date formats (`DD-MM-YYYY`, `DD/MM/YYYY`) into standardized ISO `YYYY-MM-DD` for chronological SQLite indexing.
- **Connections:** Used by all CLI scripts and core engines to query and update job records.

#### 4. `src/core/gemini.js` (AI Eligibility Engine)
- **Problem Solved:** Interfaces with Google Gemini API models while strictly monitoring and enforcing daily free-tier rate limits.
- **Key Functions:**
  - `canCallAPI(dailyLimit)`: Reads `data/.api_counter.json` and verifies available quota.
  - `checkEligibility(options)`: Sends the candidate profile and notification text/PDF to Gemini, extracting structured vacancy arrays.
- **Connections:** Consumed by `src/cli/discover.js`, `src/cli/add.js`, and `src/cli/check.js`.

#### 5. `src/core/verify.js` (Front-Gate Heuristic Filter)
- **Problem Solved:** Eliminates non-recruitment links (results, answer keys, tenders, annual reports) and ancient circulars before downloading or spending LLM tokens.
- **Key Functions:**
  - `isOfficialDomain(urlStr)`: Validates hostname against approved government/PSU suffixes.
  - `verifyNoticeCandidate(text, url)`: Evaluates anchor texts and URLs against skip keyword lists and detects corrigendum notices.
  - `checkYearRelevance(text, url)`: Rejects notices containing historical years strictly older than `currentYear - 1`.
- **Connections:** Invoked by `src/core/watcher.js`, `src/core/rss.js`, `src/core/aggregators.js`, and `src/cli/discover.js`.

#### 6. `src/cli/dashboard.js` (Mission Control UI Generator)
- **Problem Solved:** Compiles all stored database records into a single, high-performance, offline-capable reactive HTML file.
- **Key Functions:**
  - `generateDashboardHtml(jobs, stats)`: Builds the full HTML document with embedded JSON, CSS styling, and client-side reactive JavaScript.
  - `analyzeCandidateMatch(job)`: Evaluates degree alignment, age relaxations, and required experience on the fly.
  - `formatFlagLabel(flag)` / `formatFeeDisplay(rawFee)`: Formats raw database tokens and verbose fee strings into clean UI chips.
- **Connections:** Queries `src/core/database.js` and writes output to `data/dashboard.html` and `docs/index.html`.

#### 7. `src/core/telegram.js` (Alert & Document Dispatcher)
- **Problem Solved:** Delivers real-time push notifications and multi-tab binary Excel reports directly to the user's mobile device.
- **Key Functions:**
  - `sendJobAlerts(jobs)`: Filters for actionable opportunities (Tier 1/2) and transmits formatted HTML messages with apply buttons.
  - `sendDocument(filePath, caption)`: Streams generated `.xlsx` workbooks to Telegram via multi-part form data.
  - `sendMessage(htmlText)`: Sends operational and critical failure alert notices.
- **Connections:** Invoked by `src/cli/discover.js`, `src/cli/reminders.js`, and `src/cli/daily-run.js`.

---

## 8. State management and data flow

### State stores and persistence

State in GovScan AI lives across three distinct tiers:
1. **Persistent SQLite Database (`data/govscan.sqlite`):** The single source of truth for all discovered vacancies, application deadlines, processing statuses (`pending`, `completed`, `failed`), eligibility tiers (1–4), and verification notes.
2. **Quota Counter File (`data/.api_counter.json`):** An atomic JSON file tracking the active calendar date and count of Gemini API requests made.
3. **Client-Side In-Memory State (`data/dashboard.html`):** The generated HTML dashboard embeds the entire database query as a static JavaScript array (`const allJobs = [...]`). Filter state, search queries, active tabs, and layout modes are managed reactively in the browser DOM without network round-trips.

### End-to-end data flow: user manual job evaluation

Below is the step-by-step trace of adding and evaluating a job via `npm run add`:

```
User runs: npm run add -- "https://cdac.in/careers/advt-12-2026.pdf"
    │
    ▼
1. CLI Entry Point (`src/cli/add.js`)
   - Reads URL argument, verifies syntax, and initializes database via `getDB()`.
    │
    ▼
2. Document Fetch & Hash (`src/core/pdf-handler.js`)
   - Downloads PDF buffer via `downloadNotice(url, targetPath)`.
   - Calculates SHA-256 hash using `crypto.createHash('sha256')`.
   - Checks SQLite `jobs` table for matching `pdf_hash` to avoid duplicate evaluations.
    │
    ▼
3. Local Text Extraction (`src/core/pdf-handler.js`)
   - Passes buffer to `pdf-parse`. Extracts clean textual content.
    │
    ▼
4. Pre-Check & Quota Verification (`src/core/gemini.js`)
   - Calls `canCallAPI(dailyLimit)` reading `data/.api_counter.json`.
    │
    ▼
5. Gemini LLM Evaluation (`src/core/gemini.js`)
   - Constructs prompt combining `config/profile.json`, active prompt (`config/prompt_v2.txt`), and extracted text.
   - Dispatches payload to Gemini API model.
   - Increments API counter via `incrementCounter()`.
    │
    ▼
6. Schema Validation & Disqualification (`src/core/schema.js`)
   - Parses returned JSON array.
   - Enforces disqualifier rules: verifies candidate age against `max_age_for_my_category`.
   - Assigns eligibility status (`Eligible`, `Manual Review`, or `Not Eligible`) and Tier (1 to 4).
    │
    ▼
7. SQLite Persistence (`src/core/database.js`)
   - Invokes `upsertJob(job)`. Saves record to memory and flushes buffer to `data/govscan.sqlite`.
    │
    ▼
8. Telegram Dispatch (`src/core/telegram.js`)
   - If vacancy is Tier 1 or 2 and actionable, formats scannable message with days-left countdown and dispatches to Telegram bot.
```

---

## 9. API reference

GovScan AI operates as an autonomous local Node.js CLI daemon and batch automation pipeline; it does not expose inbound HTTP server endpoints or WebSocket listeners.

### Outbound external HTTP APIs

| Service | Method | Endpoint | Description | Payload / Response |
| :--- | :--- | :--- | :--- | :--- |
| **Google Gemini API** | `POST` | `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` | Evaluates notification text against profile schema | **Body:** `{ contents: [{ parts: [{ text }] }] }`<br>**Response:** Structured JSON array of vacancies |
| **Telegram Bot API** | `POST` | `https://api.telegram.org/bot{token}/sendMessage` | Transmits formatted HTML vacancy alerts and reminders | **Body:** `{ chat_id, text, parse_mode: 'HTML', reply_markup }`<br>**Response:** Telegram Message object |
| **Telegram Bot API** | `POST` | `https://api.telegram.org/bot{token}/sendDocument` | Transmits generated daily `.xlsx` workbooks | **Body:** `multipart/form-data` containing binary file buffer<br>**Response:** Telegram Message object |

---

## 10. Browser APIs and technical highlights

### 10a. Native browser APIs in dashboard UI

| API | File | How used here | Why chosen |
| :--- | :--- | :--- | :--- |
| **Web Storage API** (`localStorage`) | `src/cli/dashboard.js` | Persists per-job `applied` and `dismissed` actions (`govscan_user_actions`) client-side | Enables persistent tracking on both offline `file://` HTML files and static GitHub Pages without a backend server. |
| **Clipboard API** (`navigator.clipboard.writeText`) | `src/cli/dashboard.js` | One-click copying of job title, advt number, deadline, and portal links | Provides instant clipboard copy with zero external JS library dependencies. Includes textarea fallback for non-secure contexts. |
| **URL API / Location** (`window.location.href`) | `src/cli/dashboard.js` | Direct file download triggering for generated Excel workbook (`../exports/*.xlsx`) | Triggers native browser download dialogs for local file assets without backend routing. |
| **HTML5 Template Literals** | `src/cli/dashboard.js` | Reactive rendering of 2-column card grid and timeline buckets | Delivers sub-millisecond client-side DOM updates without virtual DOM runtime overhead (React/Vue). |

### 10b. External libraries initialization and usage

#### 1. `@google/generative-ai`
- *Initialization:* `src/core/gemini.js`
- *Key Methods:* `new GoogleGenerativeAI(apiKey)`, `genAI.getGenerativeModel({ model })`, `model.generateContent(...)`
- *Code Snippet:*
  ```javascript
  const genAI = new GoogleGenerativeAI(apiKey);
  const generativeModel = genAI.getGenerativeModel({ model });
  const result = await generativeModel.generateContent({
    contents: [{ role: 'user', parts: [{ text: userContent }] }],
    generationConfig: { responseMimeType: 'application/json' }
  });
  ```

#### 2. `sql.js`
- *Initialization:* `src/core/database.js`
- *Key Methods:* `initSqlJs()`, `new SQL.Database(buffer)`, `db.run(sql, params)`, `db.exec(sql)`, `db.export()`
- *Code Snippet:*
  ```javascript
  const SQL = await initSqlJs();
  const buffer = fs.readFileSync(DB_PATH);
  const db = new SQL.Database(buffer);
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
  ```

#### 3. `xlsx` (SheetJS)
- *Initialization:* `src/cli/export-excel.js`
- *Key Methods:* `XLSX.utils.book_new()`, `XLSX.utils.json_to_sheet(...)`, `XLSX.utils.book_append_sheet(...)`, `XLSX.writeFile(...)`
- *Code Snippet:*
  ```javascript
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 25 }, { wch: 35 }, { wch: 15 }];
  XLSX.utils.book_append_sheet(wb, ws, '1_Ready_To_Apply');
  XLSX.writeFile(wb, filePath);
  ```

#### 4. `pdf-parse`
- *Initialization:* `src/core/pdf-handler.js`
- *Key Methods:* `pdf(buffer)`
- *Code Snippet:*
  ```javascript
  import pdf from 'pdf-parse';
  const data = await pdf(buffer);
  const textContent = data.text; // Extracted raw text
  ```

#### 5. `cheerio`
- *Initialization:* `src/core/watcher.js`, `src/core/sarkari-result.js`
- *Key Methods:* `cheerio.load(html)`, `$('selector').each(...)`, `$.text()`
- *Code Snippet:*
  ```javascript
  const $ = cheerio.load(html);
  $('table tr').each((_, el) => {
    const title = $(el).find('a').text().trim();
    const href = $(el).find('a').attr('href');
  });
  ```

### 10c. Performance optimizations

1. **Heuristic Front-Gate Pre-Filtering:**
   - *File:* `src/core/verify.js`, `src/core/watcher.js`
   - *Problem Solved:* Aggregator and career pages list hundreds of non-job links (tenders, admit cards, answer keys, results).
   - *Optimization:* Eliminates >90% of links locally via regex and keyword sets prior to downloading or calling Gemini, reducing token costs and bandwidth by an order of magnitude.
2. **In-Memory WebAssembly SQLite Queries:**
   - *File:* `src/core/database.js`
   - *Problem Solved:* Disk I/O latency when scanning or filtering hundreds of vacancies across multiple criteria.
   - *Optimization:* `sql.js` executes queries entirely within in-memory WebAssembly memory space, persisting to disk only upon batch completion.
3. **Client-Side Pure CSS/JS Filtering:**
   - *File:* `src/cli/dashboard.js`
   - *Problem Solved:* Sluggish UI response when searching or switching category tabs on large datasets.
   - *Optimization:* Inlines complete dataset into static HTML. Filter and sort operations execute instantaneously in the browser without server latency.

---

## 11. Getting started

### Prerequisites

- **Node.js:** Version `>=20.0.0` (Recommended: v20 LTS or v24 LTS).
- **Git:** Installed and available on system `PATH`.
- **Operating System:** Windows 10/11, macOS, or Linux.
- **Google Gemini API Key:** Free-tier key from [Google AI Studio](https://aistudio.google.com/apikey).
- **Telegram Bot Credentials:** Bot token from [@BotFather](https://t.me/BotFather) and your numeric user chat ID from [@userinfobot](https://t.me/userinfobot).

### Installation steps

1. **Clone the repository:**
   ```bash
   git clone https://github.com/itsrajaniket/GovScan-AI.git
   cd "GovScan AI"
   ```

2. **Install project dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Open `.env` in a text editor and fill in your API credentials.

### Environment variables

| Variable | Required | Description | Example (Placeholder Only) |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | **Yes** | Google AI Studio API key | `AIzaSyD_EXAMPLE_KEY_HERE_12345` |
| `GEMINI_MODEL` | No | Active Gemini model name (defaults to `gemini-3.5-flash` or `gemini-3.8-flash`) | `gemini-3.5-flash` |
| `GEMINI_DAILY_LIMIT` | No | Daily API call ceiling (defaults to `1400`) | `1400` |
| `TELEGRAM_BOT_TOKEN` | **Yes** | HTTP API token generated by Telegram @BotFather | `123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ` |
| `TELEGRAM_CHAT_ID` | **Yes** | Numeric Telegram user chat ID from @userinfobot | `987654321` |

### Running the application

- **Run master daily pipeline:**
  ```bash
  npm run daily
  ```
- **Run discovery engine only:**
  ```bash
  npm run discover
  ```
- **Generate and open local dashboard:**
  ```bash
  npm run dashboard -- --open
  ```
- **Export multi-tab Excel workbook:**
  ```bash
  npm run excel
  ```

### Verify it works

After running `npm run dashboard -- --open`, your default web browser will open `data/dashboard.html`. You should see the **GovScan AI** mission control interface showing the profile pill, statistics grid, interactive category switcher tabs (`Ready to Apply`, `Needs Manual Review`, `All Actionable`), and the 2-column job card grid.

---

## 12. Scripts reference

| Script | Command | What it does |
| :--- | :--- | :--- |
| `daily` | `node src/cli/daily-run.js` | Executes master end-to-end pipeline: reminders, health audit, discovery, dashboard generation, Excel export, Telegram dispatch, and daily Git sync. |
| `discover` | `node src/cli/discover.js` | Scans all configured portal watchers, RSS feeds, and aggregators; extracts notices and evaluates eligibility via Gemini. |
| `dashboard` | `node src/cli/dashboard.js` | Compiles SQLite records into standalone interactive HTML dashboards at `data/dashboard.html` and `docs/index.html`. |
| `excel` | `node src/cli/export-excel.js` | Generates a 4-tab structured Excel workbook (`.xlsx`) categorized by application readiness. |
| `reminders` | `node src/cli/reminders.js` | Evaluates closing application deadlines (7 days, 2 days, today) and dispatches countdown alerts to Telegram. |
| `check` | `node src/cli/check.js` | Evaluates a single local PDF or document file against the candidate profile using Gemini. |
| `add` | `node src/cli/add.js` | Manually downloads, parses, and evaluates a single recruitment notice URL. |
| `calendar` | `node src/cli/calendar.js` | Parses an annual exam calendar URL or local PDF into `exam_calendar` (`--list` prints stored entries) and updates the dashboard. |
| `export` | `node src/cli/export-csv.js` | Exports the full SQLite database into a flat CSV format. |
| `verify-dates` | `node src/cli/verify-dates.js` | Audits and validates ISO `YYYY-MM-DD` date formatting across all stored database rows. |
| `verify-eligibility` | `node src/cli/verify-eligibility.js` | Audits and re-verifies stored eligibility tier classifications against candidate profile criteria. |

---

## 13. Configuration and customization

### 1. Update Candidate Academic & Demographic Profile
Edit `config/profile.json` to reflect your qualifications, passing year, category, and domicile:
```json
// Before:
"dob": "23-03-1999",
"category": "OBC",
"education": [
  { "level": "M.Sc", "subject": "Electronics & Communication", "percentage": 78.88 }
]

// After:
"dob": "15-08-2000",
"category": "General",
"education": [
  { "level": "B.Tech", "subject": "Computer Science & Engineering", "percentage": 82.5 }
]
```

### 2. Switch Gemini AI Model
Edit `.env` to update the active Google Gemini model when newer free-tier models are released:
```bash
# Before:
GEMINI_MODEL=gemini-3.5-flash

# After:
GEMINI_MODEL=gemini-3.8-flash
```

### 3. Add a New Career Portal Watcher
Add an entry to `watchers` in `config/sources.json`:
```json
{
  "id": "drdo_ceptam",
  "name": "DRDO CEPTAM Recruitment",
  "url": "https://www.drdo.gov.in/careers",
  "selector": "table.views-table tr",
  "tier_alignment": 1,
  "enabled": true
}
```

### 4. Adjust Telegram Alert Thresholds
Edit `config/settings.json` to change alert tiers or reminder schedules:
```json
// Before:
"telegram": {
  "alert_tiers": [1, 2],
  "deadline_reminders_days": [7, 2]
}

// After:
"telegram": {
  "alert_tiers": [1],
  "deadline_reminders_days": [5, 1]
}
```

### 5. Switch or Roll Back Eligibility Prompt
Edit `config/settings.json` to switch between `prompt_v2.txt` and the original `prompt.txt`:
```json
// Active high-signal prompt:
"prompt_file": "prompt_v2.txt"

// Roll back to baseline prompt:
"prompt_file": "prompt.txt"
```

---

## 14. Known limitations and troubleshooting

### Known limitations

1. **Scanned Image PDFs without OCR:** Complex handwritten or low-resolution image PDFs without extractable text streams rely on Gemini native vision, which uses more token quota than digital PDFs.
2. **CAPTCHA-Protected Government Portals:** Portals gated by Cloudflare Turnstile or CAPTCHAs cannot be scraped autonomously; they are flagged as blocked for manual link inspection.
3. **Dynamic Client-Side Single Page Apps:** Portals that load vacancies exclusively via complex client-side JavaScript without static HTML tables require intermediate indexer fallback.

### Troubleshooting guide

| Error | Likely Cause | Fix |
| :--- | :--- | :--- |
| `EPERM: operation not permitted, open '.git/index.lock'` | A previous Git command was interrupted or the index lock file remained open on Windows. | Delete `.git/index.lock` manually in PowerShell: `Remove-Item .git/index.lock -Force` and retry. |
| `503 Service Unavailable / Model is overloaded` | Google AI Studio free-tier model is experiencing temporary regional peak traffic. | Switch `GEMINI_MODEL=gemini-3.5-flash` in `.env` or wait a few minutes before retrying. |
| `Daily API limit reached (1400/1400)` | The safety ceiling set in `config/settings.json` or `.env` was reached for the calendar day. | The pipeline will automatically resume on the next day. To override temporarily, adjust `GEMINI_DAILY_LIMIT=1500` in `.env`. |
| `schannel: SEC_E_UNTRUSTED_ROOT` | Windows corporate proxy or firewall intercepting SSL certificates during git push. | Verify certificate chain or configure git SSL backend: `git config --global http.sslBackend schannel`. |

---

## 15. Security and privacy

- **Local Storage of Credentials:** API keys (`GEMINI_API_KEY`) and Telegram bot tokens are stored strictly inside the local `.env` file on your machine.
- **No Remote Credential Leaks:** The `.gitignore` configuration explicitly excludes `.env`, `data/govscan.sqlite`, `data/notices/`, and `logs/` from ever being staged or committed to Git.
- **Candidate Data Privacy:** The personal academic profile (`config/profile.json`) is never sent to external servers other than as prompt context inside encrypted HTTPS requests to Google Gemini for eligibility parsing.
- **No Third-Party Analytics:** GovScan AI contains zero telemetry, analytics beacons, or remote monitoring dependencies.

---

## 16. Roadmap

- [x] Embedded SQLite persistence via pure WebAssembly `sql.js`.
- [x] Multi-format notice text extraction supporting PDF, HTML, and DOCX.
- [x] AI eligibility verification with strict qualification and category-relaxed age rules.
- [x] Responsive 2-column executive dashboard with 3-way layout switcher.
- [x] Multi-tab Excel workbook generation across 4 operational readiness sheets.
- [x] Targeted Telegram alerts with scannable countdown badges and daily document dispatch.
- [x] Dynamic historical year gate rejecting pre-2025 archive notices.
- [x] Automated daily GitHub Pages deployment via `daily-run.js`.
- [x] Versioned precision eligibility prompt (`prompt_v2.txt`) with 1-line rollback and profile preference rules.
- [x] Image poster detection (`.jpg`/`.png`), `cheerio` HTML cleanup, 1-hop wrapper PDF follow, and offline wake-up network retries.
- [x] Client-side `☑️ Mark Applied` and `🙈 Dismiss` tracking persisted in `localStorage`.
- [x] Regulatory, DFI & banking exam coverage (`RBI, SEBI, NABARD, PFRDA, NPS Trust, IRDAI, IFSCA, FCI, SIDBI, NHB, EXIM, IBPS`) + 10 live Google Alerts RSS feeds (including DAE/CSIR/Telecom research labs, UPSC/SSC/State PSCs & non-GATE PSUs/NET).
- [x] Annual Exam Calendar & Monthly Forecast Roadmap (`exam_calendar` SQLite table, `npm run calendar`, `📅 Exam Roadmap` dashboard tab, and 1st-of-month Telegram forecast alerts).
- [ ] Optical Character Recognition (OCR) fallback for low-resolution scanned gazette PDFs.
- [ ] Direct application portal pre-filling integration via browser helper sidecar.
- [ ] Push notification integration for desktop native notification center.

---

## 17. Contributing

Contributions to GovScan AI are welcome. To contribute:
1. Fork the repository on GitHub.
2. Create a dedicated feature branch (`git checkout -b feature/portal-parser-enhancement` or `git checkout -b fix/date-regex`).
3. Commit your changes with clear, descriptive commit messages.
4. Push your branch to your fork (`git push origin feature/portal-parser-enhancement`).
5. Open a Pull Request detailing your changes, verification steps, and testing results.

Contributions enhancing parser coverage for regional state PSCs and central research institutes are particularly encouraged.

---

## 18. License

This project is licensed under the **MIT License** (2026). You are free to use, modify, distribute, and adapt this software for personal or commercial purposes with proper attribution.
