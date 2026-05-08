# Administrative Data Reporting System

## Purpose
Standalone administrative analytics dashboard that demonstrates how an office team can **clean program records**, maintain communication lists, track attendance, and generate **reporting-ready outputs** (CSV + Excel) from spreadsheet exports—without requiring any credentials.

## Tools used
- React + Vite (JavaScript)
- PapaParse (CSV parsing)
- Recharts (charts)
- SheetJS `xlsx` (Excel export)
- date-fns (date grouping/formatting)
- lucide-react (icons)
- Plain CSS (responsive dashboard UI)

## How to run
```bash
npm install
npm run dev
```
Vite will print a local URL (typically `http://localhost:5173`).

## How to build
```bash
npm run build
```

## Live demo
- [https://administrative-data-reporting-syste.vercel.app/](https://administrative-data-reporting-syste.vercel.app/)

## How to deploy
This project is deployment-ready because it loads CSVs from `public/data` via `fetch("/data/...")`.

### Vercel
- Import the repository in Vercel
- **Framework preset**: Vite
- **Build command**: `npm run build`
- **Output directory**: `dist`

### Netlify
- New site from Git
- **Build command**: `npm run build`
- **Publish directory**: `dist`

## Features
- Loads `public/data/raw_program_records.csv` and previews raw rows
- Cleans and standardizes:
  - student emails (trim + lowercase)
  - student names (whitespace cleanup)
  - attendance statuses → Attended / No Show / Cancelled / Registered
  - program names (standardized capitalization)
  - department names (standardized + fills missing with `Unknown`)
  - follow-up required (fills missing with `No`)
- Deduplicates on **student_email + program_name + event_date**
- KPI cards: totals, cleaned count, duplicates removed, follow-ups, attendance rate
- Charts:
  - Attendance by Program
  - Attendance Status Breakdown
  - Registrations by Department
  - Follow Ups by Program Type
  - Registrations Over Time
- Filters: Program Type, Department, Attendance Status
- Exports:
  - Download cleaned CSV
  - Download Excel report (Summary + Cleaned + Duplicates)
- Written insights section for administrative reporting

## Administrative skills demonstrated
- Data cleaning, validation checks, and standardization rules
- Spreadsheet-style reporting outputs (CSV + Excel)
- KPI definition and operational dashboards for decision making
- Communication list hygiene and follow-up tracking support
