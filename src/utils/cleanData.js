import { parseISO, isValid, format } from 'date-fns'

function safeTrim(v) {
  return typeof v === 'string' ? v.trim() : v ?? ''
}

export function normalizeEmail(email) {
  return safeTrim(email).toLowerCase()
}

export function normalizeName(name) {
  return safeTrim(name).replace(/\s+/g, ' ')
}

export function toTitleCase(value) {
  const s = safeTrim(value).toLowerCase()
  if (!s) return ''
  return s
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ')
}

export function standardizeAttendanceStatus(raw) {
  const s = safeTrim(raw).toLowerCase()
  if (!s) return 'Registered'
  if (['attended', 'yes', 'y', 'present'].includes(s)) return 'Attended'
  if (['no show', 'noshow', 'no-show', 'absent', 'n', 'no'].includes(s)) return 'No Show'
  if (['cancelled', 'canceled', 'cancel'].includes(s)) return 'Cancelled'
  if (['registered', 'reg', 'rsvp'].includes(s)) return 'Registered'
  if (s.includes('attend')) return 'Attended'
  if (s.includes('show')) return 'No Show'
  if (s.includes('cancel')) return 'Cancelled'
  return 'Registered'
}

export function standardizeDepartment(raw) {
  const s = safeTrim(raw)
  if (!s) return 'Unknown'
  const key = s.toLowerCase()
  const map = {
    'career services': 'Career Services',
    careers: 'Career Services',
    'student affairs': 'Student Affairs',
    'student success': 'Student Success',
    'academic advising': 'Academic Advising',
    advising: 'Academic Advising',
    'it support': 'IT Support',
    it: 'IT Support',
    registrar: 'Registrar',
    'financial aid': 'Financial Aid',
  }
  return map[key] || toTitleCase(s)
}

export function standardizeProgramName(raw) {
  const s = safeTrim(raw)
  if (!s) return ''
  const key = s.toLowerCase()
  const map = {
    'resume workshop': 'Resume Workshop',
    'interview prep': 'Interview Prep',
    'career fair prep': 'Career Fair Prep',
    'internship search': 'Internship Search',
    'linkedin lab': 'LinkedIn Lab',
    'cover letter clinic': 'Cover Letter Clinic',
  }
  return map[key] || toTitleCase(s)
}

export function standardizeProgramType(raw) {
  const s = safeTrim(raw).toLowerCase()
  if (!s) return 'Workshop'
  if (s.includes('work')) return 'Workshop'
  if (s.includes('web')) return 'Webinar'
  if (s.includes('1:1') || s.includes('appointment') || s.includes('advis')) return '1:1 Advising'
  if (s.includes('event')) return 'Event'
  return toTitleCase(raw)
}

export function normalizeYesNo(raw, fallback = 'No') {
  const s = safeTrim(raw).toLowerCase()
  if (!s) return fallback
  if (['yes', 'y', 'true', '1'].includes(s)) return 'Yes'
  if (['no', 'n', 'false', '0'].includes(s)) return 'No'
  return fallback
}

export function normalizeDate(raw) {
  const s = safeTrim(raw)
  if (!s) return ''
  const d = parseISO(s)
  if (isValid(d)) return format(d, 'yyyy-MM-dd')
  return s
}

export function cleanProgramRecords(rawRows) {
  const raw = rawRows.map((r, idx) => ({
    ...r,
    __row: idx + 1,
  }))

  const cleanedStage = raw.map((r) => {
    const email = normalizeEmail(r.student_email)
    const name = normalizeName(r.student_name)
    const program = standardizeProgramName(r.program_name)
    const programType = standardizeProgramType(r.program_type)
    const dept = standardizeDepartment(r.department)
    const attendance = standardizeAttendanceStatus(r.attendance_status)
    const followUp = normalizeYesNo(r.follow_up_required, 'No')
    const date = normalizeDate(r.event_date)

    return {
      ...r,
      student_email: email,
      student_name: name,
      program_name: program,
      program_type: programType,
      department: dept,
      attendance_status: attendance,
      follow_up_required: followUp,
      event_date: date,
    }
  })

  const keyOf = (r) =>
    `${r.student_email}||${r.program_name}||${r.event_date}`.toLowerCase()

  const seen = new Map()
  const duplicates = []
  const deduped = []

  for (const r of cleanedStage) {
    const k = keyOf(r)
    if (!r.student_email || !r.program_name || !r.event_date) {
      deduped.push(r)
      continue
    }
    if (seen.has(k)) {
      duplicates.push(r)
      continue
    }
    seen.set(k, true)
    deduped.push(r)
  }

  const missingBefore = missingCounts(rawRows)
  const missingAfter = missingCounts(deduped)

  return {
    rawRows: raw,
    cleanedRows: deduped,
    duplicatesRemoved: duplicates,
    counts: {
      raw: raw.length,
      cleaned: deduped.length,
      duplicatesRemoved: duplicates.length,
    },
    missing: {
      before: missingBefore,
      after: missingAfter,
    },
  }
}

export function missingCounts(rows) {
  const fields = [
    'student_email',
    'student_name',
    'program_name',
    'program_type',
    'event_date',
    'attendance_status',
    'department',
    'communication_list',
    'registration_source',
    'follow_up_required',
  ]
  const out = {}
  for (const f of fields) out[f] = 0
  for (const r of rows) {
    for (const f of fields) {
      const v = r?.[f]
      if (v === null || v === undefined || String(v).trim() === '') out[f]++
    }
  }
  return out
}

