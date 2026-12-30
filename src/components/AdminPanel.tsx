import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { STAGES } from '../content/stages/index.ts'
import { formatDurationMmSs } from '../engine/scoring.ts'
import {
  HttpApiAdapter,
  apiClient,
  type AdminAuditLogRow,
  type AdminStatsResponse,
  type AdminUserDetailResponse,
  type AdminUserRow,
  type CompetitionStatus,
  type FacultyComparisonRow,
  type LeaderboardEntry,
  type LeaderboardFilters,
  type PublicConfigResponse,
} from '../services/api.ts'
import { BrandLogos } from './BrandLogos.tsx'
import { AdminUserDetailModal } from './admin/AdminUserDetailModal.tsx'
import { SegmentedTabs, type SegmentedTabItem } from './ui/SegmentedTabs.tsx'
import { TactileButton } from './ui/TactileButton.tsx'

type AdminTab = 'overview' | 'users' | 'competition' | 'logs' | 'leaderboard'

interface AdminPanelProps {
  readonly currentUserId: string
  readonly adminEmail: string
  readonly onSettingsUpdated?: (config: PublicConfigResponse) => void
  readonly onSignOut: () => void
}

const ADMIN_TABS: readonly SegmentedTabItem<AdminTab>[] = [
  { id: 'overview', label: 'نمای کلی' },
  { id: 'users', label: 'کاربران' },
  { id: 'competition', label: 'مسابقه و گزارش' },
  { id: 'logs', label: 'لاگ‌ها' },
  { id: 'leaderboard', label: 'جدول امتیازات' },
]

const STATUS_OPTIONS: readonly {
  readonly value: CompetitionStatus
  readonly titleFa: string
  readonly descFa: string
}[] = [
  {
    value: 'open',
    titleFa: 'باز (در حال برگزاری)',
    descFa: 'دانشجویان می‌توانند مراحل را حل و امتیاز ثبت کنند.',
  },
  {
    value: 'paused',
    titleFa: 'توقف موقت',
    descFa: 'آزمایشگاه‌ها و جدول امتیازات بازند، اما ثبت امتیاز جدید موقتاً متوقف است.',
  },
  {
    value: 'ended',
    titleFa: 'پایان مسابقه',
    descFa: 'ثبت امتیاز جدید بسته است؛ جدول رتبه‌بندی و کارنامه قابل مشاهده می‌ماند.',
  },
]

const ENTRY_YEARS = [1398, 1399, 1400, 1401, 1402, 1403, 1404, 1405] as const

function getHttpAdminClient(): HttpApiAdapter | null {
  return apiClient instanceof HttpApiAdapter ? apiClient : null
}

function majorLabelFa(major?: AdminUserRow['major']): string {
  if (major === 'ee') return 'مهندسی برق'
  if (major === 'ce') return 'مهندسی کامپیوتر'
  if (major === 'other') return 'سایر'
  return 'نامشخص'
}

function statusBadgeMeta(status: CompetitionStatus): {
  readonly labelFa: string
  readonly className: string
} {
  if (status === 'paused') {
    return {
      labelFa: 'توقف موقت',
      className: 'border-amber-200 bg-amber-50 text-amber-800',
    }
  }
  if (status === 'ended') {
    return {
      labelFa: 'پایان مسابقه',
      className: 'border-red-200 bg-red-50 text-red-700',
    }
  }
  return {
    labelFa: 'در حال برگزاری',
    className: 'border-emerald-200 bg-[#ECFDF5] text-[#047857]',
  }
}

function actionLabelFa(action: string): string {
  switch (action) {
    case 'admin.settings.update':
      return 'تغییر تنظیمات مسابقه'
    case 'admin.user.reset_progress':
      return 'ریست پیشرفت کاربر'
    case 'admin.user.revoke_sessions':
      return 'لغو نشست‌های فعال کاربر'
    case 'admin.user.test_flag':
      return 'تغییر وضعیت تستی کاربر'
    case 'admin.user.delete':
      return 'حذف کاربر تستی'
    case 'admin.users.cleanup_test':
      return 'پاک‌سازی اکانت‌های تستی'
    case 'admin.export_csv':
      return 'خروجی CSV رتبه‌بندی'
    case 'auth.login_failed':
      return 'تلاش ناموفق برای ورود'
    default:
      return action
  }
}

export function AdminPanel({
  currentUserId,
  adminEmail,
  onSettingsUpdated,
  onSignOut,
}: AdminPanelProps) {
  const searchInputId = useId()
  const noticeInputId = useId()
  const cleanupInputId = useId()

  const stageTitleByOrder = useMemo<Record<number, string>>(
    () => Object.fromEntries(STAGES.map((s) => [s.order, s.titleFa])),
    [],
  )

  const [activeTab, setActiveTab] = useState<AdminTab>('overview')
  const [includeTest, setIncludeTest] = useState(false)
  const [onlyTest, setOnlyTest] = useState(false)
  const [search, setSearch] = useState('')
  const [majorFilter, setMajorFilter] = useState('all')

  const [stats, setStats] = useState<AdminStatsResponse | null>(null)
  const [users, setUsers] = useState<readonly AdminUserRow[]>([])
  const [totalUsersCount, setTotalUsersCount] = useState(0)
  const [auditLogs, setAuditLogs] = useState<readonly AdminAuditLogRow[]>([])
  const [faculties, setFaculties] = useState<readonly FacultyComparisonRow[]>([])
  const [leaderboardEntries, setLeaderboardEntries] = useState<
    readonly LeaderboardEntry[]
  >([])
  const [leaderboardFilters, setLeaderboardFilters] =
    useState<LeaderboardFilters>({ major: 'all', entryYear: 'all' })

  const [settingsStatus, setSettingsStatus] = useState<CompetitionStatus>('open')
  const [settingsNotice, setSettingsNotice] = useState('')
  const [settingsInitialized, setSettingsInitialized] = useState(false)

  const [loading, setLoading] = useState(false)
  const [errorFa, setErrorFa] = useState<string | null>(null)
  const [actionNoticeFa, setActionNoticeFa] = useState<string | null>(null)

  const [confirmCleanupOpen, setConfirmCleanupOpen] = useState(false)
  const [cleanupText, setCleanupText] = useState('')

  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailData, setDetailData] = useState<AdminUserDetailResponse | null>(
    null,
  )
  const [detailErrorFa, setDetailErrorFa] = useState<string | null>(null)

  const loadOverviewAndUsers = useCallback(async () => {
    const client = getHttpAdminClient()
    if (!client) {
      setErrorFa('پنل مدیریت فقط هنگام اتصال به سرور فعال است.')
      return
    }
    setLoading(true)
    setErrorFa(null)
    try {
      const [statsRes, usersRes, lbRes] = await Promise.all([
        client.getAdminStats(includeTest),
        client.getAdminUsers({
          search: search.trim(),
          major: majorFilter,
          onlyTest,
          page: 1,
          pageSize: 100,
        }),
        client.getLeaderboardWithFaculties(undefined, leaderboardFilters),
      ])
      setStats(statsRes)
      setUsers(usersRes.users)
      setTotalUsersCount(usersRes.total)
      setFaculties(lbRes.faculties)
      setLeaderboardEntries(lbRes.entries)
      if (!settingsInitialized) {
        setSettingsStatus(statsRes.competitionStatus)
        setSettingsNotice(statsRes.competitionNotice)
        setSettingsInitialized(true)
      }
    } catch (err) {
      setErrorFa(
        err instanceof Error
          ? err.message
          : 'دریافت اطلاعات مدیریت ناموفق بود.',
      )
    } finally {
      setLoading(false)
    }
  }, [
    includeTest,
    leaderboardFilters,
    majorFilter,
    onlyTest,
    search,
    settingsInitialized,
  ])

  const loadAuditLogs = useCallback(async () => {
    const client = getHttpAdminClient()
    if (!client) return
    try {
      const res = await client.getAdminAuditLogs(60)
      setAuditLogs(res.logs)
    } catch (err) {
      setErrorFa(
        err instanceof Error ? err.message : 'دریافت گزارش رویدادها ناموفق بود.',
      )
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadOverviewAndUsers()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadOverviewAndUsers])

  useEffect(() => {
    if (activeTab !== 'logs') return
    const timer = window.setTimeout(() => {
      void loadAuditLogs()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [activeTab, loadAuditLogs])

  const openUserDetail = async (userId: string) => {
    const client = getHttpAdminClient()
    if (!client) return
    setDetailModalOpen(true)
    setDetailLoading(true)
    setDetailErrorFa(null)
    try {
      const detail = await client.getAdminUserDetail(userId)
      setDetailData(detail)
    } catch (err) {
      setDetailErrorFa(
        err instanceof Error
          ? err.message
          : 'دریافت جزئیات دانشجو ناموفق بود.',
      )
    } finally {
      setDetailLoading(false)
    }
  }

  const refreshDetailIfOpen = async (userId: string) => {
    const client = getHttpAdminClient()
    if (!client) return
    const detail = await client.getAdminUserDetail(userId)
    setDetailData(detail)
  }

  const handleToggleTestFlag = async (userId: string, nextIsTest: boolean) => {
    const client = getHttpAdminClient()
    if (!client) return
    setActionNoticeFa(null)
    try {
      await client.setAdminUserTestFlag(userId, nextIsTest)
      setActionNoticeFa(
        nextIsTest
          ? 'کاربر به‌عنوان تستی علامت‌گذاری شد.'
          : 'کاربر به حالت عادی تغییر یافت.',
      )
      await loadOverviewAndUsers()
      if (detailModalOpen && detailData?.user.id === userId) {
        await refreshDetailIfOpen(userId)
      }
    } catch (err) {
      setErrorFa(
        err instanceof Error ? err.message : 'تغییر وضعیت تستی ناموفق بود.',
      )
    }
  }

  const handleResetUserProgress = async (userId: string, stageId?: number) => {
    const client = getHttpAdminClient()
    if (!client) return
    setActionNoticeFa(null)
    try {
      await client.resetAdminUserProgress(userId, stageId)
      setActionNoticeFa(
        stageId !== undefined
          ? `پیشرفت مرحلهٔ ${stageId} ریست شد.`
          : 'کل پیشرفت دانشجو ریست شد.',
      )
      await Promise.all([loadOverviewAndUsers(), refreshDetailIfOpen(userId)])
    } catch (err) {
      setDetailErrorFa(
        err instanceof Error ? err.message : 'ریست پیشرفت ناموفق بود.',
      )
    }
  }

  const handleRevokeUserSessions = async (userId: string) => {
    const client = getHttpAdminClient()
    if (!client) return
    setActionNoticeFa(null)
    try {
      const revoked = await client.revokeAdminUserSessions(userId)
      setActionNoticeFa(`${revoked} نشست فعال این دانشجو بسته شد.`)
      await refreshDetailIfOpen(userId)
    } catch (err) {
      setDetailErrorFa(
        err instanceof Error ? err.message : 'لغو نشست‌ها ناموفق بود.',
      )
    }
  }

  const handleDeleteUser = async (userId: string) => {
    const client = getHttpAdminClient()
    if (!client) return
    setActionNoticeFa(null)
    try {
      await client.deleteAdminUser(userId)
      setActionNoticeFa('حساب تستی با موفقیت حذف شد.')
      setDetailModalOpen(false)
      setDetailData(null)
      await loadOverviewAndUsers()
    } catch (err) {
      setErrorFa(
        err instanceof Error ? err.message : 'حذف کاربر ناموفق بود.',
      )
    }
  }

  const handleSaveSettings = async () => {
    const client = getHttpAdminClient()
    if (!client) return
    setActionNoticeFa(null)
    setErrorFa(null)
    try {
      const updated = await client.updateAdminSettings({
        status: settingsStatus,
        notice: settingsNotice.trim(),
      })
      setSettingsStatus(updated.status)
      setSettingsNotice(updated.notice)
      setActionNoticeFa('وضعیت و اطلاعیهٔ مسابقه ذخیره شد.')
      onSettingsUpdated?.(updated)
      await loadOverviewAndUsers()
    } catch (err) {
      setErrorFa(
        err instanceof Error ? err.message : 'ذخیرهٔ تنظیمات مسابقه ناموفق بود.',
      )
    }
  }

  const handleCleanupTestUsers = async () => {
    const client = getHttpAdminClient()
    if (!client) return
    setActionNoticeFa(null)
    try {
      const deleted = await client.cleanupAdminTestUsers()
      setConfirmCleanupOpen(false)
      setCleanupText('')
      setActionNoticeFa(`${deleted} کاربر تستی به‌طور کامل پاک‌سازی شد.`)
      await loadOverviewAndUsers()
    } catch (err) {
      setErrorFa(
        err instanceof Error ? err.message : 'پاک‌سازی کاربران تستی ناموفق بود.',
      )
    }
  }

  const handleExportCsv = async () => {
    const client = getHttpAdminClient()
    if (!client) return
    try {
      const blob = await client.exportAdminCsvBlob(includeTest)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const today = new Date().toISOString().slice(0, 10)
      a.href = url
      a.download = `ieee-asmu-leaderboard-${today}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setActionNoticeFa('فایل گزارش CSV با موفقیت آماده و دانلود شد.')
    } catch (err) {
      setErrorFa(
        err instanceof Error ? err.message : 'خروجی CSV با خطا مواجه شد.',
      )
    }
  }

  const maxStageFunnel = Math.max(
    1,
    ...(stats?.stageFunnel.map((s) => s.completionCount) ?? [1]),
  )
  const eeStat = faculties.find((f) => f.major === 'ee')
  const ceStat = faculties.find((f) => f.major === 'ce')
  const otherStat = faculties.find((f) => f.major === 'other')
  const currentStatusBadge = statusBadgeMeta(
    stats?.competitionStatus ?? settingsStatus,
  )

  return (
    <div className="flex flex-1 flex-col">
      {/* Dedicated Minimal Management Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <BrandLogos variant="header" compact />
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#00629B]/30 bg-[#EEF6FB] px-2.5 py-1 text-xs font-bold text-[#00629B]">
              پنل مدیریت
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              dir="ltr"
              className="hidden font-mono text-xs text-slate-500 sm:inline"
            >
              {adminEmail}
            </span>
            <TactileButton
              onClick={() => {
                void loadOverviewAndUsers()
                if (activeTab === 'logs') void loadAuditLogs()
              }}
              className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB]"
            >
              به‌روزرسانی
            </TactileButton>
            <TactileButton
              onClick={onSignOut}
              className="min-h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              خروج
            </TactileButton>
          </div>
        </div>

        <div className="border-t border-slate-100 bg-slate-50/70">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
            <SegmentedTabs
              ariaLabel="بخش‌های پنل مدیریت"
              items={ADMIN_TABS}
              value={activeTab}
              onChange={(tab) => setActiveTab(tab)}
            />
            <span
              className={`hidden shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-bold sm:inline-flex ${currentStatusBadge.className}`}
            >
              وضعیت مسابقه: {currentStatusBadge.labelFa}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {errorFa ? (
          <div
            role="alert"
            className="mb-4 border-s-2 border-red-600 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800"
          >
            {errorFa}
          </div>
        ) : null}

        {actionNoticeFa ? (
          <div
            role="status"
            className="mb-4 flex items-center justify-between gap-2 border-s-2 border-[#10B981] bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#047857]"
          >
            <span>{actionNoticeFa}</span>
            <button
              type="button"
              onClick={() => setActionNoticeFa(null)}
              className="rounded px-2 py-0.5 text-[#047857] hover:bg-white/60"
            >
              ✕
            </button>
          </div>
        ) : null}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-extrabold text-[#0B1220] sm:text-xl">
                  آمار کلی رویداد و پیشرفت دانشجویان
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  حساب مدیریت از آمار شرکت‌کنندگان و رتبه‌بندی جدا شده است.
                </p>
              </div>
              <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={includeTest}
                  onChange={(e) => setIncludeTest(e.target.checked)}
                  className="h-4 w-4 accent-[#00629B]"
                />
                <span>شامل کاربران تستی ({stats?.testUsersCount ?? 0})</span>
              </label>
            </div>

            {stats ? (
              <>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] font-semibold text-slate-500">
                      دانشجویان ثبت‌نامی
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1 font-mono text-2xl font-extrabold text-[#0B1220] tabular-nums"
                    >
                      {stats.totalUsers}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] font-semibold text-slate-500">
                      بازیکنان فعال (حداقل ۱ مرحله)
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1 font-mono text-2xl font-extrabold text-[#00629B] tabular-nums"
                    >
                      {stats.activeUsers}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] font-semibold text-slate-500">
                      اتمام کامل (۸ از ۸)
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1 font-mono text-2xl font-extrabold text-[#047857] tabular-nums"
                    >
                      {stats.eightOfEightCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] font-semibold text-slate-500">
                      میانگین امتیاز فعال‌ها
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1 font-mono text-2xl font-extrabold text-[#0B1220] tabular-nums"
                    >
                      {stats.averageScore}
                    </div>
                  </div>
                  <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-1">
                    <div className="text-[11px] font-semibold text-slate-500">
                      وضعیت سامانه
                    </div>
                    <div className="mt-2">
                      <span
                        className={`inline-flex rounded-md border px-2.5 py-1 text-xs font-bold ${currentStatusBadge.className}`}
                      >
                        {currentStatusBadge.labelFa}
                      </span>
                    </div>
                  </div>
                </div>

                {/* EE vs CE Summary */}
                <section className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-extrabold text-[#0B1220]">
                      مقایسهٔ مهندسی برق در برابر مهندسی کامپیوتر
                    </h2>
                    {otherStat && otherStat.participantCount > 0 ? (
                      <span className="text-xs text-slate-500">
                        سایر رشته‌ها: {otherStat.participantCount} شرکت‌کننده ·
                        میانگین امتیاز {otherStat.averageScore}
                      </span>
                    ) : null}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-[#EEF6FB]/60 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-extrabold text-[#00629B]">
                          مهندسی برق
                        </span>
                        <span className="text-xs text-slate-600">
                          {eeStat?.participantCount ?? 0} شرکت‌کننده
                        </span>
                      </div>
                      <div className="mt-2 flex items-baseline justify-between text-xs">
                        <span className="text-slate-600">میانگین امتیاز</span>
                        <span
                          dir="ltr"
                          className="font-mono text-base font-extrabold text-[#0B1220]"
                        >
                          {eeStat?.averageScore ?? 0}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-amber-50/60 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-extrabold text-amber-800">
                          مهندسی کامپیوتر
                        </span>
                        <span className="text-xs text-slate-600">
                          {ceStat?.participantCount ?? 0} شرکت‌کننده
                        </span>
                      </div>
                      <div className="mt-2 flex items-baseline justify-between text-xs">
                        <span className="text-slate-600">میانگین امتیاز</span>
                        <span
                          dir="ltr"
                          className="font-mono text-base font-extrabold text-[#0B1220]"
                        >
                          {ceStat?.averageScore ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Stage Funnel */}
                <section className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 text-sm font-extrabold text-[#0B1220]">
                    قیف تکمیل مراحل ۱ تا ۸
                  </h2>
                  <div className="space-y-2.5">
                    {stats.stageFunnel.map((s) => {
                      const pct = Math.round(
                        (s.completionCount / maxStageFunnel) * 100,
                      )
                      return (
                        <div
                          key={s.stageId}
                          className="grid grid-cols-[120px_1fr_auto] items-center gap-3 text-xs sm:grid-cols-[200px_1fr_auto]"
                        >
                          <div className="truncate font-semibold text-[#0B1220]">
                            <span
                              dir="ltr"
                              className="me-1.5 font-mono text-[#00629B]"
                            >
                              0{s.stageId}
                            </span>
                            {stageTitleByOrder[s.stageId] ??
                              `مرحله ${s.stageId}`}
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-[#00629B]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div
                            dir="ltr"
                            className="font-mono text-[11px] text-slate-600 tabular-nums"
                          >
                            {s.completionCount} حل ·{' '}
                            {formatDurationMmSs(s.averageSolveTimeSeconds)} ·{' '}
                            {s.averageHints}H
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </section>
              </>
            ) : loading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                در حال بارگذاری آمار…
              </div>
            ) : null}
          </div>
        ) : null}

        {/* TAB 2: USERS */}
        {activeTab === 'users' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-lg font-extrabold text-[#0B1220]">
                فهرست دانشجویان ({totalUsersCount})
              </h1>
              <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={onlyTest}
                  onChange={(e) => setOnlyTest(e.target.checked)}
                  className="h-4 w-4 accent-amber-600"
                />
                <span>فقط کاربران تستی</span>
              </label>
            </div>

            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_200px]">
              <div>
                <label htmlFor={searchInputId} className="sr-only">
                  جستجوی نام یا ایمیل
                </label>
                <input
                  id={searchInputId}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جستجوی نام یا ایمیل دانشجو…"
                  className="min-h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
                />
              </div>
              <select
                aria-label="فیلتر رشته"
                value={majorFilter}
                onChange={(e) => setMajorFilter(e.target.value)}
                className="min-h-10 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
              >
                <option value="all">همهٔ رشته‌ها</option>
                <option value="ee">مهندسی برق</option>
                <option value="ce">مهندسی کامپیوتر</option>
                <option value="other">سایر</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[740px] border-collapse text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                    <th className="px-3.5 py-3">نام و ایمیل</th>
                    <th className="px-3.5 py-3">رشته / ورودی</th>
                    <th className="px-3.5 py-3">مراحل</th>
                    <th className="px-3.5 py-3">امتیاز</th>
                    <th className="px-3.5 py-3">زمان</th>
                    <th className="px-3.5 py-3">وضعیت</th>
                    <th className="px-3.5 py-3">مدیریت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        {loading
                          ? 'در حال بارگذاری…'
                          : 'کاربری با این فیلتر پیدا نشد.'}
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-[#0B1220]">
                            {u.displayName}
                          </div>
                          <div
                            dir="ltr"
                            className="mt-0.5 font-mono text-[11px] text-slate-500"
                          >
                            {u.email}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 text-slate-600">
                          {majorLabelFa(u.major)}
                          {u.entryYear ? (
                            <span
                              dir="ltr"
                              className="ms-1 font-mono text-[11px]"
                            >
                              · {u.entryYear}
                            </span>
                          ) : null}
                        </td>
                        <td
                          dir="ltr"
                          className="px-3.5 py-3 font-mono text-slate-700 tabular-nums"
                        >
                          {u.completedCount}/8
                        </td>
                        <td
                          dir="ltr"
                          className="px-3.5 py-3 font-mono font-bold text-[#00629B] tabular-nums"
                        >
                          {u.totalScore}
                        </td>
                        <td
                          dir="ltr"
                          className="px-3.5 py-3 font-mono text-slate-600 tabular-nums"
                        >
                          {formatDurationMmSs(u.totalTimeSeconds)}
                        </td>
                        <td className="px-3.5 py-3">
                          {u.isTest ? (
                            <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                              تستی
                            </span>
                          ) : (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                              عادی
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-3">
                          <TactileButton
                            onClick={() => void openUserDetail(u.id)}
                            className="min-h-8 rounded-lg border border-[#00629B]/30 bg-[#EEF6FB] px-3 py-1 text-[11px] font-bold text-[#00629B] hover:bg-[#00629B] hover:text-white"
                          >
                            جزئیات و مدیریت
                          </TactileButton>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* TAB 3: COMPETITION & REPORTS */}
        {activeTab === 'competition' ? (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h1 className="text-base font-extrabold text-[#0B1220] sm:text-lg">
                وضعیت برگزاری مسابقه و اطلاعیه عمومی
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                تغییر این تنظیمات بلافاصله برای همهٔ دانشجویان اعمال می‌شود.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {STATUS_OPTIONS.map((opt) => {
                  const selected = settingsStatus === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSettingsStatus(opt.value)}
                      className={`rounded-xl border p-4 text-right transition-colors ${
                        selected
                          ? 'border-[#00629B] bg-[#EEF6FB]'
                          : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#0B1220]">
                          {opt.titleFa}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`h-3 w-3 rounded-full border ${
                            selected
                              ? 'border-[#00629B] bg-[#00629B]'
                              : 'border-slate-300 bg-white'
                          }`}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] leading-5 text-slate-600">
                        {opt.descFa}
                      </p>
                    </button>
                  )
                })}
              </div>

              <div className="mt-4">
                <label
                  htmlFor={noticeInputId}
                  className="mb-1.5 block text-xs font-bold text-[#0B1220]"
                >
                  متن اطلاعیه کوتاه برای دانشجویان (اختیاری)
                </label>
                <input
                  id={noticeInputId}
                  type="text"
                  maxLength={280}
                  value={settingsNotice}
                  onChange={(e) => setSettingsNotice(e.target.value)}
                  placeholder="مثلاً: مهلت ارسال پاسخ‌های مسابقه تا ساعت ۱۸ امشب تمدید شد."
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
                />
              </div>

              <div className="mt-4 flex justify-end">
                <TactileButton
                  onClick={() => void handleSaveSettings()}
                  className="min-h-11 rounded-lg bg-[#00629B] px-5 py-2 text-xs font-bold text-white hover:bg-[#004E7C]"
                >
                  ذخیرهٔ تنظیمات مسابقه
                </TactileButton>
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-extrabold text-[#0B1220]">
                  گزارش و خروجی رتبه‌بندی (CSV)
                </h2>
                <p className="mt-1 text-xs leading-6 text-slate-600">
                  خروجی اکسل‌سازگار شامل رتبه، نام نمایشی، ایمیل، رشته، ورودی،
                  امتیاز کل و زمان (بدون حساب مدیریت).
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={includeTest}
                      onChange={(e) => setIncludeTest(e.target.checked)}
                      className="h-4 w-4 accent-[#00629B]"
                    />
                    <span>درج کاربران تستی در خروجی</span>
                  </label>
                  <TactileButton
                    onClick={() => void handleExportCsv()}
                    className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#00629B] hover:border-[#00629B] hover:bg-[#EEF6FB]"
                  >
                    دانلود فایل CSV
                  </TactileButton>
                </div>
              </div>

              <div className="rounded-2xl border border-red-200 bg-white p-5">
                <h2 className="text-sm font-extrabold text-red-700">
                  پاک‌سازی اکانت‌های تستی
                </h2>
                <p className="mt-1 text-xs leading-6 text-slate-600">
                  پیش از اعلام نتایج نهایی می‌توانید همهٔ حساب‌هایی را که به‌عنوان
                  «تستی» علامت‌گذاری شده‌اند حذف کنید.
                </p>
                {!confirmCleanupOpen ? (
                  <div className="mt-4">
                    <TactileButton
                      disabled={(stats?.testUsersCount ?? 0) === 0}
                      onClick={() => setConfirmCleanupOpen(true)}
                      className="min-h-10 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      حذف همهٔ اکانت‌های تستی ({stats?.testUsersCount ?? 0})
                    </TactileButton>
                  </div>
                ) : (
                  <div className="mt-3 space-y-2 rounded-xl border border-red-200 bg-red-50 p-3">
                    <label
                      htmlFor={cleanupInputId}
                      className="block text-[11px] font-semibold text-red-900"
                    >
                      برای تأیید، عبارت{' '}
                      <span dir="ltr" className="font-mono font-bold">
                        DELETE_TEST_USERS
                      </span>{' '}
                      را وارد کنید:
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <input
                        id={cleanupInputId}
                        dir="ltr"
                        type="text"
                        value={cleanupText}
                        onChange={(e) => setCleanupText(e.target.value)}
                        placeholder="DELETE_TEST_USERS"
                        className="min-h-9 flex-1 rounded-lg border border-red-300 bg-white px-3 py-1 font-mono text-xs text-[#0B1220]"
                      />
                      <TactileButton
                        disabled={cleanupText.trim() !== 'DELETE_TEST_USERS'}
                        onClick={() => void handleCleanupTestUsers()}
                        className="min-h-9 rounded-lg bg-red-600 px-3 py-1 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-40"
                      >
                        تأیید حذف
                      </TactileButton>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmCleanupOpen(false)
                          setCleanupText('')
                        }}
                        className="min-h-9 rounded-lg px-2.5 text-xs text-slate-600 hover:bg-white"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : null}

        {/* TAB 4: AUDIT LOGS */}
        {activeTab === 'logs' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="text-lg font-extrabold text-[#0B1220]">
                گزارش رویدادهای اخیر سامانه
              </h1>
              <TactileButton
                onClick={() => void loadAuditLogs()}
                className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                بارگذاری مجدد
              </TactileButton>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[700px] border-collapse text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                    <th className="px-3.5 py-3">زمان</th>
                    <th className="px-3.5 py-3">رویداد</th>
                    <th className="px-3.5 py-3">عامل</th>
                    <th className="px-3.5 py-3">هدف</th>
                    <th className="px-3.5 py-3">جزئیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        هنوز رویدادی ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5 text-[11px] text-slate-500">
                          {new Date(log.createdAtMs).toLocaleString('fa-IR')}
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-[#0B1220]">
                          {actionLabelFa(log.action)}
                        </td>
                        <td
                          dir="ltr"
                          className="px-3.5 py-2.5 font-mono text-[11px] text-slate-600"
                        >
                          {log.actorEmail ?? 'system'}
                        </td>
                        <td
                          dir="ltr"
                          className="px-3.5 py-2.5 font-mono text-[11px] text-slate-500"
                        >
                          {log.targetType && log.targetId
                            ? `${log.targetType}:${log.targetId.slice(0, 8)}`
                            : '—'}
                        </td>
                        <td
                          dir="ltr"
                          className="max-w-64 truncate px-3.5 py-2.5 font-mono text-[11px] text-slate-500"
                        >
                          {log.meta ? JSON.stringify(log.meta) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* TAB 5: READ-ONLY LEADERBOARD PREVIEW */}
        {activeTab === 'leaderboard' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-extrabold text-[#0B1220]">
                  پیش‌نمایش جدول امتیازات دانشجویان
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  رتبه‌بندی واقعی بدون احتساب حساب‌های مدیریت و تستی
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="فیلتر رشته در جدول امتیازات"
                  value={leaderboardFilters.major}
                  onChange={(e) =>
                    setLeaderboardFilters((prev) => ({
                      ...prev,
                      major: e.target.value as LeaderboardFilters['major'],
                    }))
                  }
                  className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                >
                  <option value="all">همهٔ رشته‌ها</option>
                  <option value="ee">برق</option>
                  <option value="ce">کامپیوتر</option>
                  <option value="other">سایر</option>
                </select>
                <select
                  aria-label="فیلتر سال ورودی در جدول امتیازات"
                  value={
                    leaderboardFilters.entryYear === 'all'
                      ? 'all'
                      : String(leaderboardFilters.entryYear)
                  }
                  onChange={(e) =>
                    setLeaderboardFilters((prev) => ({
                      ...prev,
                      entryYear:
                        e.target.value === 'all'
                          ? 'all'
                          : Number(e.target.value),
                    }))
                  }
                  className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                >
                  <option value="all">همهٔ ورودی‌ها</option>
                  {ENTRY_YEARS.map((y) => (
                    <option key={y} value={y}>
                      ورودی {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[600px] border-collapse text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                    <th className="px-3.5 py-3">رتبه</th>
                    <th className="px-3.5 py-3">دانشجو</th>
                    <th className="px-3.5 py-3">رشته</th>
                    <th className="px-3.5 py-3">مراحل</th>
                    <th className="px-3.5 py-3">امتیاز</th>
                    <th className="px-3.5 py-3">زمان</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaderboardEntries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        هنوز رکوردی ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    leaderboardEntries.map((entry, idx) => (
                      <tr key={entry.userId} className="hover:bg-slate-50/70">
                        <td
                          dir="ltr"
                          className="px-3.5 py-3 font-mono font-bold text-slate-500 tabular-nums"
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-[#0B1220]">
                            {entry.displayName}
                          </div>
                          <div
                            dir="ltr"
                            className="font-mono text-[11px] text-slate-500"
                          >
                            {entry.maskedEmail}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 text-slate-600">
                          {majorLabelFa(entry.major)}
                          {entry.entryYear ? ` · ${entry.entryYear}` : ''}
                        </td>
                        <td
                          dir="ltr"
                          className="px-3.5 py-3 font-mono tabular-nums"
                        >
                          {entry.completedCount}/8
                        </td>
                        <td
                          dir="ltr"
                          className="px-3.5 py-3 font-mono font-bold text-[#00629B] tabular-nums"
                        >
                          {entry.totalScore}
                        </td>
                        <td
                          dir="ltr"
                          className="px-3.5 py-3 font-mono text-slate-600 tabular-nums"
                        >
                          {formatDurationMmSs(entry.totalTimeSeconds)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </main>

      <AdminUserDetailModal
        open={detailModalOpen}
        loading={detailLoading}
        detail={detailData}
        errorFa={detailErrorFa}
        currentUserId={currentUserId}
        stageTitleByOrder={stageTitleByOrder}
        onClose={() => {
          setDetailModalOpen(false)
          setDetailErrorFa(null)
        }}
        onResetProgress={handleResetUserProgress}
        onRevokeSessions={handleRevokeUserSessions}
        onToggleTestFlag={handleToggleTestFlag}
        onDeleteUser={handleDeleteUser}
      />
    </div>
  )
}

export default AdminPanel
