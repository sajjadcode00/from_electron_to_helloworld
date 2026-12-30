import { useEffect, useId, useState, type FormEvent } from 'react'
import { formatDurationMmSs } from '../engine/scoring.ts'
import type {
  FacultyComparisonRow,
  LeaderboardEntry,
  LeaderboardFilters,
  MajorCode,
} from '../services/api.ts'
import { TactileButton } from './ui/TactileButton.tsx'

interface LeaderboardModalProps {
  readonly open: boolean
  readonly entries: readonly LeaderboardEntry[]
  readonly faculties: readonly FacultyComparisonRow[]
  readonly filters: LeaderboardFilters
  readonly loading: boolean
  readonly errorFa: string | null
  readonly totalStages: number
  readonly isLocalMock: boolean
  readonly isGuest: boolean
  readonly currentDisplayName: string
  readonly onChangeFilters: (next: LeaderboardFilters) => void
  readonly onRetry: () => void
  readonly onUpdateDisplayName: (nextName: string) => Promise<void>
  readonly onOpenRules: () => void
  readonly onClose: () => void
}

const MAJOR_PILLS: readonly { readonly id: 'all' | MajorCode; readonly label: string }[] = [
  { id: 'all', label: 'همه' },
  { id: 'ee', label: 'برق' },
  { id: 'ce', label: 'کامپیوتر' },
  { id: 'other', label: 'سایر' },
]

const ENTRY_YEARS = [1398, 1399, 1400, 1401, 1402, 1403, 1404, 1405] as const

function majorLabelFa(major?: MajorCode | null): string {
  if (major === 'ee') return 'برق'
  if (major === 'ce') return 'کامپیوتر'
  if (major === 'other') return 'سایر'
  return ''
}

export function LeaderboardModal({
  open,
  entries,
  faculties,
  filters,
  loading,
  errorFa,
  totalStages,
  isLocalMock,
  isGuest,
  currentDisplayName,
  onChangeFilters,
  onRetry,
  onUpdateDisplayName,
  onOpenRules,
  onClose,
}: LeaderboardModalProps) {
  const displayNameId = useId()
  const yearFilterId = useId()
  const [draftName, setDraftName] = useState(currentDisplayName)
  const [savedNotice, setSavedNotice] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) {
    return null
  }

  const ee = faculties.find((f) => f.major === 'ee')
  const ce = faculties.find((f) => f.major === 'ce')
  const other = faculties.find((f) => f.major === 'other')

  const eeAvg = ee?.averageScore ?? 0
  const ceAvg = ce?.averageScore ?? 0
  const sumAvg = eeAvg + ceAvg
  const eeBarPct = sumAvg > 0 ? Math.round((eeAvg / sumAvg) * 100) : 50

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault()
    await onUpdateDisplayName(draftName)
    setSavedNotice(true)
    window.setTimeout(() => setSavedNotice(false), 2000)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="منوی امتیازات"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#0B1220] shadow-sm">
        <div aria-hidden="true" className="h-1 w-full bg-[#00629B]" />
        <div className="max-h-[88vh] overflow-y-auto p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1220]">
                منوی امتیازات آزمایشگاه
              </h2>
              <p className="mt-1 text-xs font-medium text-[#00629B]">
                رتبه‌بندی: بیشترین امتیاز — در صورت تساوی، کمترین زمان
              </p>
            </div>
            <div className="flex items-center gap-2">
              <TactileButton
                onClick={onOpenRules}
                className="min-h-10 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#00629B] hover:bg-[#EEF6FB]"
              >
                قوانین امتیازدهی
              </TactileButton>
              <TactileButton
                aria-label="بستن منوی امتیازات"
                onClick={onClose}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                بستن ✕
              </TactileButton>
            </div>
          </div>

          {isLocalMock ? (
            <div className="mt-3 border-s-2 border-[#00629B] bg-[#EEF6FB] px-3.5 py-2.5 text-xs leading-6 text-[#0B1220]">
              حالت پیش‌نمایش محلی فعال است (امتیازات فقط روی این دستگاه ذخیره
              می‌شود).
            </div>
          ) : null}

          {errorFa ? (
            <div
              role="alert"
              className="mt-3 flex flex-wrap items-center justify-between gap-2 border-s-2 border-red-600 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
            >
              <span>{errorFa}</span>
              <TactileButton
                onClick={onRetry}
                className="min-h-9 rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                تلاش مجدد
              </TactileButton>
            </div>
          ) : null}

          {/* EE vs CE Rivalry Panel */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#0B1220]">
                برق در برابر کامپیوتر
              </h3>
              <span className="text-[11px] font-medium text-slate-500">
                مقایسهٔ عملکرد دانشکده‌ها بر اساس میانگین امتیاز شرکت‌کنندگان
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {/* EE Card */}
              <div className="rounded-xl border border-[#00629B]/25 bg-white p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#00629B]">
                    مهندسی برق
                  </span>
                  <span className="rounded-full bg-[#EEF6FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#00629B]">
                    بر اساس{' '}
                    <span dir="ltr" className="font-mono tabular-nums">
                      {ee?.participantCount ?? 0}
                    </span>{' '}
                    شرکت‌کننده
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">میانگین امتیاز</div>
                    <div
                      dir="ltr"
                      className="mt-0.5 font-mono text-sm font-extrabold text-[#00629B] tabular-nums"
                    >
                      {ee?.averageScore ?? 0}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">میانگین زمان</div>
                    <div
                      dir="ltr"
                      className="mt-0.5 font-mono text-sm font-bold text-[#0B1220] tabular-nums"
                    >
                      {formatDurationMmSs(ee?.averageTimeSeconds ?? 0)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">مراحل حل‌شده</div>
                    <div
                      dir="ltr"
                      className="mt-0.5 font-mono text-sm font-bold text-[#047857] tabular-nums"
                    >
                      {ee?.totalCompletedStages ?? 0}
                    </div>
                  </div>
                </div>
              </div>

              {/* CE Card */}
              <div className="rounded-xl border border-teal-700/25 bg-white p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#0F766E]">
                    مهندسی کامپیوتر
                  </span>
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0F766E]">
                    بر اساس{' '}
                    <span dir="ltr" className="font-mono tabular-nums">
                      {ce?.participantCount ?? 0}
                    </span>{' '}
                    شرکت‌کننده
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">میانگین امتیاز</div>
                    <div
                      dir="ltr"
                      className="mt-0.5 font-mono text-sm font-extrabold text-[#0F766E] tabular-nums"
                    >
                      {ce?.averageScore ?? 0}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">میانگین زمان</div>
                    <div
                      dir="ltr"
                      className="mt-0.5 font-mono text-sm font-bold text-[#0B1220] tabular-nums"
                    >
                      {formatDurationMmSs(ce?.averageTimeSeconds ?? 0)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">مراحل حل‌شده</div>
                    <div
                      dir="ltr"
                      className="mt-0.5 font-mono text-sm font-bold text-[#047857] tabular-nums"
                    >
                      {ce?.totalCompletedStages ?? 0}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Subtle Head-to-Head Progress Bar */}
            <div className="mt-3">
              <div
                aria-label="نوار مقایسه میانگین امتیاز برق و کامپیوتر"
                className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200"
              >
                <div
                  style={{ width: `${eeBarPct}%` }}
                  className="motion-safe-transition bg-[#00629B] transition-[width] duration-300"
                />
                <div
                  style={{ width: `${100 - eeBarPct}%` }}
                  className="motion-safe-transition bg-[#0F766E] transition-[width] duration-300"
                />
              </div>
              {other && other.participantCount > 0 ? (
                <p className="mt-2 text-[11px] text-slate-500">
                  سایر رشته‌ها:{' '}
                  <span dir="ltr" className="font-mono font-semibold">
                    {other.participantCount}
                  </span>{' '}
                  شرکت‌کننده · میانگین امتیاز{' '}
                  <span dir="ltr" className="font-mono font-semibold">
                    {other.averageScore}
                  </span>
                </p>
              ) : null}
            </div>
          </div>

          {!isGuest ? (
            <form
              onSubmit={(e) => void handleSaveName(e)}
              className="mt-4 flex flex-wrap items-end gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
            >
              <div className="min-w-44 flex-1">
                <label
                  htmlFor={displayNameId}
                  className="mb-1 block text-xs font-semibold text-[#0B1220]"
                >
                  نام نمایشی شما در جدول امتیازات و کارت اتمام:
                </label>
                <input
                  id={displayNameId}
                  type="text"
                  maxLength={40}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="نام نمایشی…"
                  className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
                />
              </div>
              <TactileButton
                type="submit"
                className="min-h-10 rounded-lg bg-[#00629B] px-4 py-2 text-xs font-bold text-white hover:bg-[#004E7C]"
              >
                {savedNotice ? 'ذخیره شد ✓' : 'ذخیرهٔ نام'}
              </TactileButton>
            </form>
          ) : (
            <div className="mt-4 border-s-2 border-amber-600 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
              شما در حالت مهمان هستید؛ برای ثبت امتیاز و حضور در رتبه‌بندی با
              جیمیل وارد شوید.
            </div>
          )}

          {/* Compact Major & Entry Year Filters */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="فیلتر رشته تحصیلی"
              className="flex flex-wrap items-center gap-1.5"
            >
              {MAJOR_PILLS.map((pill) => {
                const active = (filters.major ?? 'all') === pill.id
                return (
                  <TactileButton
                    key={pill.id}
                    aria-pressed={active}
                    onClick={() =>
                      onChangeFilters({ ...filters, major: pill.id })
                    }
                    className={`min-h-9 rounded-lg border px-3 py-1 text-xs font-semibold ${
                      active
                        ? 'border-[#00629B] bg-[#00629B] text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {pill.label}
                  </TactileButton>
                )
              })}
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor={yearFilterId}
                className="text-xs font-semibold text-slate-600"
              >
                سال ورودی:
              </label>
              <select
                id={yearFilterId}
                value={filters.entryYear ?? 'all'}
                onChange={(e) => {
                  const val = e.target.value
                  onChangeFilters({
                    ...filters,
                    entryYear: val === 'all' ? 'all' : Number(val),
                  })
                }}
                className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
              >
                <option value="all">همهٔ ورودی‌ها</option>
                {ENTRY_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Editorial Ranked Table */}
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            {loading ? (
              <div className="px-4 py-10 text-center text-xs text-slate-500">
                در حال بارگذاری جدول امتیازات…
              </div>
            ) : entries.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-500">
                هنوز رکوردی با این فیلتر ثبت نشده است.
              </div>
            ) : (
              <table className="w-full border-collapse text-right text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2.5 text-center font-semibold">
                      رتبه
                    </th>
                    <th className="px-3 py-2.5 font-semibold">نام نمایشی</th>
                    <th className="px-3 py-2.5 font-semibold">رشته / ورودی</th>
                    <th className="px-3 py-2.5 text-center font-semibold">
                      مراحل
                    </th>
                    <th className="px-3 py-2.5 text-center font-semibold">
                      امتیاز
                    </th>
                    <th className="px-3 py-2.5 text-center font-semibold">
                      زمان کل
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {entries.map((entry, idx) => {
                    const rank = entry.rank ?? idx + 1
                    const rankLabel = String(rank).padStart(2, '0')
                    const topMarkerClass =
                      rank === 1
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : rank === 2
                          ? 'border-slate-300 bg-slate-100 text-slate-700'
                          : rank === 3
                            ? 'border-orange-300 bg-orange-50 text-orange-800'
                            : 'border-slate-200 bg-white text-slate-500'
                    const mLabel = majorLabelFa(entry.major)

                    return (
                      <tr
                        key={entry.userId}
                        className={
                          entry.isCurrentUser ? 'bg-[#EEF6FB]' : 'bg-white'
                        }
                      >
                        <td className="px-3 py-3 text-center">
                          <span
                            dir="ltr"
                            className={`inline-flex min-w-8 items-center justify-center rounded-md border px-1.5 py-0.5 font-mono text-xs font-bold tabular-nums ${topMarkerClass}`}
                          >
                            {rankLabel}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-bold text-[#0B1220]">
                            <span>{entry.displayName}</span>
                            {entry.isCurrentUser ? (
                              <span className="mr-1.5 rounded bg-[#00629B]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#00629B]">
                                شما
                              </span>
                            ) : null}
                          </div>
                          <div
                            dir="ltr"
                            className="mt-0.5 text-right font-mono text-[11px] text-slate-500"
                          >
                            {entry.maskedEmail}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <div className="flex flex-wrap items-center gap-1">
                            {mLabel ? (
                              <span
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                  entry.major === 'ee'
                                    ? 'bg-[#EEF6FB] text-[#00629B]'
                                    : entry.major === 'ce'
                                      ? 'bg-teal-50 text-[#0F766E]'
                                      : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {mLabel}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                            {entry.entryYear ? (
                              <span
                                dir="ltr"
                                className="font-mono text-[11px] text-slate-500 tabular-nums"
                              >
                                {entry.entryYear}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td
                          dir="ltr"
                          className="px-3 py-3 text-center font-mono text-xs text-slate-700 tabular-nums"
                        >
                          {entry.completedCount}/{totalStages}
                        </td>
                        <td
                          dir="ltr"
                          className="px-3 py-3 text-center font-mono font-bold text-[#00629B] tabular-nums"
                        >
                          {entry.totalScore}
                        </td>
                        <td
                          dir="ltr"
                          className="px-3 py-3 text-center font-mono text-xs text-[#047857] tabular-nums"
                        >
                          {formatDurationMmSs(entry.totalTimeSeconds)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default LeaderboardModal
