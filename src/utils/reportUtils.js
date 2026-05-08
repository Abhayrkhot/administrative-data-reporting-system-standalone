import { parseISO, isValid, format, startOfMonth } from 'date-fns'

function safeNum(n) {
  const x = Number(n)
  return Number.isFinite(x) ? x : 0
}

export function applyFilters(rows, filters) {
  return rows.filter((r) => {
    if (filters.program_type !== 'All' && r.program_type !== filters.program_type) return false
    if (filters.department !== 'All' && r.department !== filters.department) return false
    if (filters.attendance_status !== 'All' && r.attendance_status !== filters.attendance_status)
      return false
    return true
  })
}

export function computeKpis(rows, totals) {
  const followUps = rows.filter((r) => r.follow_up_required === 'Yes').length
  const attended = rows.filter((r) => r.attendance_status === 'Attended').length
  const attendanceRate = rows.length ? attended / rows.length : 0

  return {
    totalRecords: totals?.raw ?? rows.length,
    cleanedRecords: totals?.cleaned ?? rows.length,
    duplicatesRemoved: totals?.duplicatesRemoved ?? 0,
    followUpsNeeded: followUps,
    attendanceRate,
  }
}

export function chartAttendanceByProgram(rows) {
  const map = new Map()
  for (const r of rows) {
    const k = r.program_name || 'Unknown'
    const cur = map.get(k) || { program: k, attended: 0, total: 0 }
    cur.total++
    if (r.attendance_status === 'Attended') cur.attended++
    map.set(k, cur)
  }
  return [...map.values()]
    .map((d) => ({ ...d, attendance_rate: d.total ? d.attended / d.total : 0 }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 12)
}

export function chartAttendanceStatusBreakdown(rows) {
  const map = new Map()
  for (const r of rows) {
    const k = r.attendance_status || 'Registered'
    map.set(k, (map.get(k) || 0) + 1)
  }
  return [...map.entries()].map(([status, count]) => ({ status, count }))
}

export function chartRegistrationsByDepartment(rows) {
  const map = new Map()
  for (const r of rows) {
    const k = r.department || 'Unknown'
    map.set(k, (map.get(k) || 0) + 1)
  }
  return [...map.entries()]
    .map(([department, count]) => ({ department, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
}

export function chartFollowUpsByProgramType(rows) {
  const map = new Map()
  for (const r of rows) {
    const k = r.program_type || 'Workshop'
    const cur = map.get(k) || { program_type: k, follow_ups: 0, total: 0 }
    cur.total++
    if (r.follow_up_required === 'Yes') cur.follow_ups++
    map.set(k, cur)
  }
  return [...map.values()].sort((a, b) => b.follow_ups - a.follow_ups)
}

export function chartRegistrationsOverTime(rows) {
  const map = new Map()
  for (const r of rows) {
    const d = parseISO(r.event_date)
    if (!isValid(d)) continue
    const m = startOfMonth(d)
    const key = format(m, 'yyyy-MM')
    map.set(key, (map.get(key) || 0) + 1)
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([month, count]) => ({ month, count }))
}

export function computeInsights(rows) {
  const byProgram = new Map()
  const byDept = new Map()
  const bySource = new Map()
  let followUps = 0

  for (const r of rows) {
    const p = r.program_name || 'Unknown'
    const curP = byProgram.get(p) || { program: p, attended: 0, total: 0 }
    curP.total++
    if (r.attendance_status === 'Attended') curP.attended++
    byProgram.set(p, curP)

    const d = r.department || 'Unknown'
    byDept.set(d, (byDept.get(d) || 0) + 1)

    const s = r.registration_source || 'Unknown'
    bySource.set(s, (bySource.get(s) || 0) + 1)

    if (r.follow_up_required === 'Yes') followUps++
  }

  const topAttendance = [...byProgram.values()]
    .map((x) => ({ ...x, rate: x.total ? x.attended / x.total : 0 }))
    .sort((a, b) => b.rate - a.rate || b.total - a.total)[0]

  const topDept = [...byDept.entries()].sort((a, b) => b[1] - a[1])[0]
  const topSource = [...bySource.entries()].sort((a, b) => b[1] - a[1])[0]

  return {
    insights: [
      topAttendance
        ? `Highest attendance: ${topAttendance.program} (${Math.round(topAttendance.rate * 100)}% of ${topAttendance.total} registrations).`
        : 'Highest attendance: not enough data.',
      topDept
        ? `Most registrations by department: ${topDept[0]} (${topDept[1]} registrations).`
        : 'Most registrations by department: not enough data.',
      `Follow ups needed: ${followUps}.`,
      topSource
        ? `Most common registration source: ${topSource[0]} (${topSource[1]}).`
        : 'Most common registration source: not enough data.',
    ],
    callouts: [
      {
        title: 'Data quality focus',
        value:
          'Standardized capitalization, attendance statuses, departments, and follow-up fields; removed duplicates by email + program + date.',
      },
      {
        title: 'Operational use',
        value:
          'Supports communication list hygiene, follow-up triage, and monthly participation reporting without requiring credentials.',
      },
    ],
  }
}

export function fmtPercent(n) {
  return `${Math.round(safeNum(n) * 100)}%`
}

