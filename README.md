# CRM Data Quality Auditor

**Diagnose, quantify, and prioritize CRM data quality issues — with dollar impact.**

Every revenue forecast, pipeline report, and lead score is only as good as the data behind it. After 6 months of use, most CRMs become a swamp: duplicate accounts from migrations, orphan deals from departed reps, zombie opportunities that should have been closed months ago. This tool finds those problems, scores their severity, and tells you exactly how much revenue is at risk.

![CRM Auditor — Health Report](docs/report.png)

## Live Demo

**[→ Try it live on GitHub Pages](https://antmend.github.io/crm-auditor/)**

Click **Load Demo Data** to audit a fictional SaaS company (TechFlow) with 500 deals, 150 accounts, and 300 contacts — all with realistic data quality issues baked in.

---

## Why This Exists

RevOps teams spend 30–40% of their time cleaning data. The problem isn't that people don't know their CRM is dirty — it's that they can't see *where* the problems are, *how bad* they are, and *what to fix first*.

This tool answers three questions:

1. **How healthy is my CRM?** → A blended health score that weighs both record quality and revenue impact
2. **Where are the problems?** → Five targeted audits across completeness, duplicates, orphans, stale records, and formatting
3. **What's the dollar cost?** → Every issue category tied to pipeline revenue at risk, so you can prioritize by business impact

---

## What It Does

### Upload & Column Mapping
Upload up to 3 CSV files (Deals required, Accounts and Contacts optional). The system auto-detects column mappings using alias matching, then presents a Klaviyo-style confirmation screen where you verify or correct each mapping before running the audit.

![CRM Auditor — Upload & Mapping](docs/upload.png)

### Executive Summary
The first thing you see isn't a number — it's a narrative. "$5.9M of your $31.9M pipeline (18%) is at risk. Marcus Chen appears inactive — 14 deals worth $306K have no one working them. 31 deals have gone dark." Auto-generated from audit results, reads like a consultant's brief.

### Revenue at Risk
A stacked pipeline bar shows exactly how much revenue each problem category is putting at risk. Deals are deduplicated — each deal counts once under its most severe problem, so dollars are never double-counted.

### CRM Radiograph
The signature visualization. Every deal in your CRM rendered as a single cell, colored by its worst data quality issue, sorted from sickest to healthiest. At a glance you see: "16% of my deals have problems, and they cluster around orphans and stale records." Hover any cell for deal details.

![CRM Auditor — Audit Breakdown](docs/breakdown.png)

### Issue Explorer
A filterable, searchable, exportable table of every issue found. Filter by audit type, severity, or file. Export to CSV for batch remediation in your CRM.

---

## The Five Audits

| Audit | What It Finds | Scoring | Weight |
|-------|--------------|---------|--------|
| **Completeness** | Missing fields — empty amounts, stages, owners, close dates | Weighted fill rate: critical fields ×3, optional ×1 | 25% |
| **Duplicates** | Account name fuzzy matches + duplicate contact emails | (1 − dup_rate)² — quadratic because duplicates compound | 20% |
| **Orphans** | Deals with no/inactive owner, broken account references | (1 − orphan_rate)² — every orphan is unworked revenue | 25% |
| **Stale Records** | Open deals with no activity past configurable threshold | (1 − stale_rate) — linear, some staleness is normal | 15% |
| **Format** | Email typos, phone junk, stage inconsistencies, bad amounts | (1 − dirty_rate) — linear, proportional impact | 15% |

### Health Score: Records × Revenue

Individual audit scores measure **what fraction of records are healthy**. But a CRM can have 96% clean records and still have 18% of its pipeline at risk — because the dirty records happen to be high-value deals.

The global health score blends both signals:

```
Global Score = Record Score × 0.6 + Revenue Score × 0.4
```

Where `Record Score` is the weighted average of the five audit scores, and `Revenue Score = (1 − revenue_at_risk / total_pipeline) × 100`. This ensures that a few high-value problem deals pull the score down proportionally to their business impact.

### Duplicate Detection: Dice Coefficient with Blocking

Comparing every account name against every other is O(n²). With 5,000 accounts that's 12.5M comparisons.

Instead: normalize names (lowercase, strip suffixes like Inc/Corp/LLC), group by first 3 characters (blocking), then compare only within blocks using Dice coefficient on character bigrams. This reduces to O(n × k) where k is the largest block size (typically <20).

```
"Nexus Digital" → normalize → "nexus" → block key "nex"
"NEXUS Digital Solutions" → normalize → "nexus" → block key "nex"
→ Same block → Dice("nexus", "nexus") = 1.0 → Duplicate
```

Threshold: ≥0.80 = probable duplicate. Everything runs client-side in the browser.

### Inactive Owner Detection

Rather than requiring a list of active reps (which a CSV export doesn't include), the system infers inactivity from the data: if an owner has 3+ deals and their most recent activity across all deals is >75 days ago, they're flagged as inactive. This catches the classic "rep who left and nobody reassigned their deals."

---

## Demo Data: The TechFlow Story

The built-in demo isn't random noise — it's a narrative. TechFlow is an 18-month-old SaaS company with 12 reps, a $35K average deal, and the kind of CRM mess that happens at every growth-stage startup:

- **The departed rep**: Marcus Chen left 3 months ago. His 14 deals ($480K) sit untouched with no one working them.
- **The bad import**: 6 months ago, someone imported 80 conference leads from a messy CSV. Result: European phone formats mixed with US, email typos (gmial.com, hotmal.com), and blank Industry fields everywhere.
- **The migration duplicates**: When TechFlow moved from spreadsheets to their CRM, "Nexus Digital" became three accounts: "Nexus Digital", "NEXUS Digital Solutions", and "Nexus Digital Inc" — each with separate deals.
- **The zombie deals**: 15 opportunities have been sitting in "Demo Scheduled" or "Proposal Sent" for 200+ days. Nobody closed them as lost.
- **The stage anarchy**: Some reps enter "Closed Won", others "Closed-Won", one types "Won", another "closed won" in lowercase.

When an interviewer explores the data, they should recognize every one of these scenarios from their own experience.

---

## Tech Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Framework | React 18 + Vite | Same stack as other portfolio projects, fast HMR |
| CSV Parsing | PapaParse | Battle-tested, handles edge cases (quoted commas, BOM) |
| Fuzzy Matching | Dice coefficient + blocking | O(n×k) vs O(n²), runs smoothly at 5K records |
| Deployment | GitHub Pages | Zero-cost, one-command deploy |
| Backend | None | 100% client-side — your data never leaves your browser |

Single-file architecture (~900 LOC). No component library, no CSS framework. Every pixel is intentional.

---

## Run Locally

```bash
git clone https://github.com/antmend/crm-auditor.git
cd crm-auditor
npm install
npm run dev
```

Open `http://localhost:5173/crm-auditor/`

### Build & Deploy

```bash
npm run build          # outputs to dist/
npm run preview        # preview production build locally
```

---

## Portfolio Context

This is project 3 of 6 in a RevOps portfolio. Each project demonstrates a different facet of revenue operations:

| # | Project | Focus | Status |
|---|---------|-------|--------|
| 1 | [Pipeline Intelligence Dashboard](https://antmend.github.io/pipeline-dashboard) | Visual analytics | ✅ Live |
| 2 | [RevCast](https://antmend.github.io/revcast) | Probabilistic forecasting | ✅ Live |
| 3 | **CRM Data Quality Auditor** | Operational diagnostics | ✅ Live |
| 4 | Lead Scoring & Routing Engine | Scoring models | 🔜 Next |
| 5 | GTM Systems Teardown | Tech stack analysis | 📋 Planned |
| 6 | RevOps Interactive Playbook | Strategic frameworks | 📋 Planned |

The first two projects are analytical and visual. This one is **operational** — it demonstrates understanding of the unglamorous but critical work of data quality that underpins everything else in RevOps.

---

## License

MIT
