import React, { useEffect, useMemo, useState } from 'react'
import Papa from 'papaparse'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BarChart3, Database, FileText, Layers, MailCheck, Percent, Rows3, Users } from 'lucide-react'

import KpiCard from './components/KpiCard.jsx'
import FilterPanel from './components/FilterPanel.jsx'
import DataTable from './components/DataTable.jsx'
import InsightPanel from './components/InsightPanel.jsx'

import { cleanProgramRecords } from './utils/cleanData.js'
import {
  applyFilters,
  chartAttendanceByProgram,
  chartAttendanceStatusBreakdown,
  chartFollowUpsByProgramType,
  chartRegistrationsByDepartment,
  chartRegistrationsOverTime,
  computeInsights,
  computeKpis,
  fmtPercent,
} from './utils/reportUtils.js'
import { downloadCsv, downloadExcelReport } from './utils/downloadUtils.js'

const COLORS = ['#22c55e', '#d4a017', '#f0b04e', '#ff5b7d', '#45d483', '#9ca3af']

export default function App() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rawRows, setRawRows] = useState([])
  const [cleaned, setCleaned] = useState(null)

  const [filters, setFilters] = useState({
    program_type: 'All',
    department: 'All',
    attendance_status: 'All',
  })

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        setLoading(true)
        setError('')
        const res = await fetch('/data/raw_program_records.csv')
        if (!res.ok) throw new Error(`CSV request failed (${res.status})`)
        const text = await res.text()
        const parsed = Papa.parse(text, { header: true, skipEmptyLines: true })
        if (parsed.errors?.length) {
          throw new Error(parsed.errors[0]?.message || 'CSV parse error')
        }
        const rows = parsed.data
        const cleanedResult = cleanProgramRecords(rows)
        if (!cancelled) {
          setRawRows(cleanedResult.rawRows)
          setCleaned(cleanedResult)
        }
      } catch (e) {
        if (!cancelled) setError(e?.message || 'Failed to load data.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const cleanedRows = cleaned?.cleanedRows || []
  const filteredRows = useMemo(() => applyFilters(cleanedRows, filters), [cleanedRows, filters])

  const programTypes = useMemo(() => {
    const set = new Set(cleanedRows.map((r) => r.program_type).filter(Boolean))
    return ['All', ...[...set].sort()]
  }, [cleanedRows])

  const departments = useMemo(() => {
    const set = new Set(cleanedRows.map((r) => r.department).filter(Boolean))
    return ['All', ...[...set].sort()]
  }, [cleanedRows])

  const statuses = useMemo(() => {
    const set = new Set(cleanedRows.map((r) => r.attendance_status).filter(Boolean))
    return ['All', ...[...set].sort()]
  }, [cleanedRows])

  const kpis = useMemo(() => computeKpis(filteredRows, cleaned?.counts), [filteredRows, cleaned])
  const insights = useMemo(() => computeInsights(filteredRows), [filteredRows])

  const charts = useMemo(() => {
    return {
      attendanceByProgram: chartAttendanceByProgram(filteredRows),
      statusBreakdown: chartAttendanceStatusBreakdown(filteredRows),
      regsByDept: chartRegistrationsByDepartment(filteredRows),
      followUpsByType: chartFollowUpsByProgramType(filteredRows),
      regsOverTime: chartRegistrationsOverTime(filteredRows),
    }
  }, [filteredRows])

  const missingBefore = cleaned?.missing?.before || {}
  const missingAfter = cleaned?.missing?.after || {}

  const canDownload = !loading && !error && cleanedRows.length

  const onReset = () =>
    setFilters({ program_type: 'All', department: 'All', attendance_status: 'All' })

  return (
    <div className="appShell">
      <header className="topBar">
        <div className="topBarInner">
          <div className="brand">
            <div className="brandMark" aria-hidden="true" />
            <div className="brandText">
              <strong>Administrative Data Reporting System</strong>
              <span>Program records cleaning • communication lists • reporting outputs</span>
            </div>
          </div>
          <div className="statusPills">
            <div className="pill">
              Data source: <b>/public/data</b>
            </div>
            <div className="pill">
              Records loaded: <b>{cleaned?.counts?.raw ?? 0}</b>
            </div>
          </div>
        </div>
      </header>

      <main className="container">
        {loading ? (
          <div className="card">
            <div className="loading">
              <div className="spinner" aria-hidden="true" />
              Loading `raw_program_records.csv` from `/public/data`…
            </div>
          </div>
        ) : null}

        {error ? <div className="error">Error: {error}</div> : null}

        {!loading && !error ? (
          <>
            <section className="grid kpis" style={{ marginBottom: 14 }}>
              <KpiCard title="Total Records" value={kpis.totalRecords} icon={Database} />
              <KpiCard title="Cleaned Records" value={kpis.cleanedRecords} icon={Layers} />
              <KpiCard
                title="Duplicates Removed"
                value={kpis.duplicatesRemoved}
                icon={Users}
                subvalue="Email + program + date dedupe"
              />
              <KpiCard title="Follow Ups Needed" value={kpis.followUpsNeeded} icon={MailCheck} />
              <KpiCard
                title="Attendance Rate"
                value={fmtPercent(kpis.attendanceRate)}
                icon={Percent}
                subvalue="Attended / total registrations"
              />
            </section>

            <section className="layout" style={{ marginBottom: 14 }}>
              <aside className="sidebar">
                <div className="nav">
                  <div className="navItem active">
                    <BarChart3 size={16} /> Dashboard
                  </div>
                  <div className="navItem">
                    <Rows3 size={16} /> Data preview
                  </div>
                  <div className="navItem">
                    <FileText size={16} /> Exports
                  </div>
                </div>

                <FilterPanel
                  title="Filters & exports"
                  subtitle="Refine metrics and download cleaned outputs."
                  filters={[
                    { key: 'program_type', label: 'Program Type', options: programTypes },
                    { key: 'department', label: 'Department', options: departments },
                    { key: 'attendance_status', label: 'Attendance Status', options: statuses },
                  ]}
                  values={filters}
                  onChange={(key, value) => setFilters((p) => ({ ...p, [key]: value }))}
                  onReset={onReset}
                  actions={[
                    {
                      key: 'csv',
                      label: 'Download Cleaned CSV',
                      kind: 'csv',
                      primary: true,
                      disabled: !canDownload,
                      onClick: () => downloadCsv('cleaned_program_records', cleanedRows),
                    },
                    {
                      key: 'excel',
                      label: 'Download Excel Report',
                      kind: 'excel',
                      disabled: !canDownload,
                      onClick: () =>
                        downloadExcelReport('administrative_report', [
                          { name: 'Summary', rows: [summaryRow(kpis, cleaned)] },
                          { name: 'Cleaned Records', rows: cleanedRows },
                          { name: 'Duplicates Removed', rows: cleaned?.duplicatesRemoved || [] },
                        ]),
                    },
                  ]}
                />
              </aside>

              <div className="contentStack">
                <InsightPanel
                  title="Written insights"
                  subtitle="Auto-generated highlights for administrative reporting."
                  insights={insights.insights}
                  callouts={insights.callouts}
                />

                <div className="card">
                  <div className="cardHeader">
                    <div>
                      <h3>Data quality checks</h3>
                      <p>Missing values before/after cleaning and default fills.</p>
                    </div>
                  </div>
                  <div className="cardBody">
                    <div className="twoCol">
                      <div className="callout">
                        <p className="calloutTitle">Missing values (raw)</p>
                        <p className="calloutValue">
                          Department: <b>{missingBefore.department ?? 0}</b> • Follow up required:{' '}
                          <b>{missingBefore.follow_up_required ?? 0}</b>
                        </p>
                      </div>
                      <div className="callout">
                        <p className="calloutTitle">Missing values (cleaned)</p>
                        <p className="calloutValue">
                          Department: <b>{missingAfter.department ?? 0}</b> • Follow up required:{' '}
                          <b>{missingAfter.follow_up_required ?? 0}</b>
                        </p>
                      </div>
                    </div>
                    <div style={{ marginTop: 12 }}>
                      <div className="pill">
                        Before → after: <b>{cleaned?.counts?.raw ?? 0}</b> →{' '}
                        <b>{cleaned?.counts?.cleaned ?? 0}</b> rows
                      </div>
                    </div>
                  </div>
                </div>

                <section className="grid charts">
              <ChartCard title="Attendance by Program" subtitle="Attended vs total (top programs).">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={charts.attendanceByProgram}>
                    <CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false} />
                    <XAxis dataKey="program" tick={{ fill: 'rgba(231,238,252,.75)', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'rgba(231,238,252,.75)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(9,15,27,.92)',
                        border: '1px solid rgba(255,255,255,.12)',
                        borderRadius: 12,
                      }}
                    />
                    <Legend />
                    <Bar dataKey="total" name="Registrations" fill="#6aa7ff" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="attended" name="Attended" fill="#7ee2c3" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Attendance Status Breakdown" subtitle="Standardized statuses.">
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(9,15,27,.92)',
                        border: '1px solid rgba(255,255,255,.12)',
                        borderRadius: 12,
                      }}
                    />
                    <Legend />
                    <Pie
                      data={charts.statusBreakdown}
                      dataKey="count"
                      nameKey="status"
                      innerRadius={55}
                      outerRadius={95}
                      paddingAngle={2}
                    >
                      {charts.statusBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Registrations by Department" subtitle="Top departments by volume.">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={charts.regsByDept} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid stroke="rgba(255,255,255,.08)" horizontal={false} />
                    <XAxis type="number" tick={{ fill: 'rgba(231,238,252,.75)', fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="department"
                      tick={{ fill: 'rgba(231,238,252,.75)', fontSize: 11 }}
                      width={120}
                    />
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(9,15,27,.92)',
                        border: '1px solid rgba(255,255,255,.12)',
                        borderRadius: 12,
                      }}
                    />
                    <Bar dataKey="count" name="Registrations" fill="#6aa7ff" radius={[0, 8, 8, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Follow Ups by Program Type" subtitle="Operational follow-up workload.">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={charts.followUpsByType}>
                    <CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false} />
                    <XAxis
                      dataKey="program_type"
                      tick={{ fill: 'rgba(231,238,252,.75)', fontSize: 11 }}
                    />
                    <YAxis tick={{ fill: 'rgba(231,238,252,.75)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(9,15,27,.92)',
                        border: '1px solid rgba(255,255,255,.12)',
                        borderRadius: 12,
                      }}
                    />
                    <Legend />
                    <Bar dataKey="follow_ups" name="Follow ups" fill="#ffcc66" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="total" name="Total" fill="#7ee2c3" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Registrations Over Time" subtitle="Monthly trend line for reporting.">
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={charts.regsOverTime}>
                    <CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: 'rgba(231,238,252,.75)', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'rgba(231,238,252,.75)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(9,15,27,.92)',
                        border: '1px solid rgba(255,255,255,.12)',
                        borderRadius: 12,
                      }}
                    />
                    <Line type="monotone" dataKey="count" stroke="#6aa7ff" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
                </section>

                <section className="grid" style={{ gap: 14 }}>
                  <DataTable
                    title="Raw data preview"
                    subtitle="First 12 rows from `raw_program_records.csv` (before cleaning)."
                    footnote={`${rawRows.length} rows`}
                    columns={rawColumns}
                    rows={rawRows.slice(0, 12).map((r) => ({ ...r, __key: `raw-${r.__row}` }))}
                    density="compact"
                  />

                  <DataTable
                    title="Cleaned data preview"
                    subtitle="First 12 rows after cleaning and deduplication."
                    footnote={`${cleanedRows.length} rows`}
                    columns={cleanColumns}
                    rows={cleanedRows.slice(0, 12).map((r, i) => ({ ...r, __key: `clean-${i}` }))}
                    density="compact"
                  />

                  <DataTable
                    title="Duplicates removed"
                    subtitle="Rows dropped by dedupe on email + program + event date."
                    footnote={`${cleaned?.duplicatesRemoved?.length || 0} rows`}
                    columns={cleanColumns}
                    rows={(cleaned?.duplicatesRemoved || [])
                      .slice(0, 12)
                      .map((r, i) => ({ ...r, __key: `dup-${i}` }))}
                    density="compact"
                  />
                </section>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  )
}

function ChartCard({ title, subtitle, children }) {
  return (
    <div className="card">
      <div className="cardHeader">
        <div>
          <h3>{title}</h3>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
      </div>
      <div className="cardBody">{children}</div>
    </div>
  )
}

function summaryRow(kpis, cleaned) {
  return {
    total_records: cleaned?.counts?.raw ?? 0,
    cleaned_records: cleaned?.counts?.cleaned ?? 0,
    duplicates_removed: cleaned?.counts?.duplicatesRemoved ?? 0,
    follow_ups_needed: kpis.followUpsNeeded,
    attendance_rate: fmtPercent(kpis.attendanceRate),
  }
}

const rawColumns = [
  { key: 'record_id', label: 'Record', width: 110, render: (v) => <span className="mono">{v}</span> },
  { key: 'student_name', label: 'Student' },
  { key: 'student_email', label: 'Email', render: (v) => <span className="mono">{v}</span> },
  { key: 'program_name', label: 'Program' },
  { key: 'program_type', label: 'Type', width: 130 },
  { key: 'event_date', label: 'Date', width: 120, render: (v) => <span className="mono">{v}</span> },
  { key: 'attendance_status', label: 'Attendance', width: 140 },
  { key: 'department', label: 'Dept', width: 160 },
]

const cleanColumns = [
  { key: 'record_id', label: 'Record', width: 110, render: (v) => <span className="mono">{v}</span> },
  { key: 'student_name', label: 'Student' },
  { key: 'student_email', label: 'Email', render: (v) => <span className="mono">{v}</span> },
  { key: 'program_name', label: 'Program' },
  { key: 'program_type', label: 'Type', width: 130 },
  { key: 'event_date', label: 'Date', width: 120, render: (v) => <span className="mono">{v}</span> },
  { key: 'attendance_status', label: 'Attendance', width: 140 },
  { key: 'department', label: 'Dept', width: 160 },
  { key: 'registration_source', label: 'Source', width: 150 },
  { key: 'follow_up_required', label: 'Follow up', width: 120 },
]
