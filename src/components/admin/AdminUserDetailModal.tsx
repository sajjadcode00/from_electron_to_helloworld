import { useEffect, useState } from 'react'
import { formatDurationMmSs } from '../../engine/scoring.ts'
import type { AdminUserDetailResponse } from '../../services/api.ts'
import { TactileButton } from '../ui/TactileButton.tsx'

interface AdminUserDetailModalProps {
  readonly open: boolean
  readonly loading: boolean
  readonly detail: AdminUserDetailResponse | null
  readonly errorFa: string | null
  readonly currentUserId: string
  readonly stageTitleByOrder: Readonly<Record<number, string>>
  readonly onClose: () => void
  readonly onResetProgress: (userId: string, stageId?: number) => Promise<void>
  readonly onRevokeSessions: (userId: string) => Promise<void>
  readonly onToggleTestFlag: (userId: string, nextIsTest: boolean) => Promise<void>
  readonly onDeleteUser: (userId: string) => Promise<void>
}

function majorLabelFa(major: AdminUserDetailResponse['user']['major']): string {
  if (major === 'ee') return 'مهندسی برق'
  if (major === 'ce') return 'مهندسی کامپیوتر'
  if (major === 'other') return 'سایر'
  return 'مشخص نشده'
}

export function AdminUserDetailModal({
  open,
  loading,
  detail,
  errorFa,
  currentUserId,
  stageTitleByOrder,
  onClose,
  onResetProgress,
  onRevokeSessions,
  onToggleTestFlag,
  onDeleteUser,
}: AdminUserDetailModalProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [confirmResetAll, setConfirmResetAll] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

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

  const completionMap = new Map(
    (detail?.completions ?? []).map((c) => [c.stageId, c]),
  )
  const totalUserScore = (detail?.completions ?? []).reduce(
    (sum, c) => sum + c.bestScore,
    0,
  )
  const totalUserTime = (detail?.completions ?? []).reduce(
    (sum, c) => sum + c.bestTimeSeconds,
    0,
  )

  const handleAction = async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key)
    try {
      await fn()
    } finally {
      setBusyAction(null)
    }
  }

  const isSelf = detail?.user.id === currentUserId

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="جزئیات دانشجو"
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
              <h2 className="text-base font-extrabold text-[#0B1220] sm:text-lg">
                پرونده و پیشرفت دانشجو
              </h2>
              {detail ? (
                <p
                  dir="ltr"
                  className="mt-0.5 font-mono text-xs text-slate-500"
                >
                  {detail.user.email}
                </p>
              ) : null}
            </div>
            <TactileButton
              onClick={onClose}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              بستن ✕
            </TactileButton>
          </div>

          {errorFa ? (
            <div
              role="alert"
              className="mt-4 border-s-2 border-red-600 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
            >
              {errorFa}
            </div>
          ) : null}

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              در حال دریافت جزئیات کاربر…
            </div>
          ) : detail ? (
            <div className="mt-4 space-y-5">
              {/* Profile Metadata Cards */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-semibold text-slate-500">
                    نام نمایشی
                  </div>
                  <div className="mt-1 truncate text-sm font-bold text-[#0B1220]">
                    {detail.user.displayName}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-semibold text-slate-500">
                    رشته و ورودی
                  </div>
                  <div className="mt-1 text-xs font-bold text-[#0B1220]">
                    {majorLabelFa(detail.user.major)}
                    {detail.user.entryYear ? (
                      <span dir="ltr" className="ms-1.5 font-mono text-slate-600">
                        · {detail.user.entryYear}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-semibold text-slate-500">
                    مجموع امتیاز و زمان
                  </div>
                  <div
                    dir="ltr"
                    className="mt-1 font-mono text-sm font-bold text-[#00629B] tabular-nums"
                  >
                    {totalUserScore} pts · {formatDurationMmSs(totalUserTime)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-semibold text-slate-500">
                    نشست فعال / وضعیت
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs font-bold">
                    <span dir="ltr" className="font-mono text-[#0B1220]">
                      {detail.activeSessionCount} active
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] ${
                        detail.user.isTest
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-[#ECFDF5] text-[#047857]'
                      }`}
                    >
                      {detail.user.isTest ? 'حساب تستی' : 'دانشجوی عادی'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Per-Stage Breakdown */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full min-w-[680px] border-collapse text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                      <th className="px-3 py-2.5">مرحله</th>
                      <th className="px-3 py-2.5">وضعیت</th>
                      <th className="px-3 py-2.5">امتیاز</th>
                      <th className="px-3 py-2.5">زمان</th>
                      <th className="px-3 py-2.5">راهنما / خطا</th>
                      <th className="px-3 py-2.5">به‌روزرسانی</th>
                      <th className="px-3 py-2.5">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((stageOrder) => {
                      const row = completionMap.get(stageOrder)
                      return (
                        <tr key={stageOrder} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2.5 font-semibold text-[#0B1220]">
                            <span
                              dir="ltr"
                              className="me-2 inline-block w-5 font-mono text-[#00629B]"
                            >
                              0{stageOrder}
                            </span>
                            {stageTitleByOrder[stageOrder] ??
                              `مرحله ${stageOrder}`}
                          </td>
                          <td className="px-3 py-2.5">
                            {row ? (
                              <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-bold text-[#047857]">
                                تکمیل‌شده
                              </span>
                            ) : (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                                حل‌نشده
                              </span>
                            )}
                          </td>
                          <td
                            dir="ltr"
                            className="px-3 py-2.5 font-mono font-bold text-[#00629B] tabular-nums"
                          >
                            {row ? row.bestScore : '—'}
                          </td>
                          <td
                            dir="ltr"
                            className="px-3 py-2.5 font-mono text-slate-600 tabular-nums"
                          >
                            {row
                              ? formatDurationMmSs(row.bestTimeSeconds)
                              : '—'}
                          </td>
                          <td
                            dir="ltr"
                            className="px-3 py-2.5 font-mono text-slate-600 tabular-nums"
                          >
                            {row
                              ? `${row.hintCount}H / ${row.mistakeCount}M${
                                  row.golfInstructions !== null
                                    ? ` · Golf ${row.golfInstructions}`
                                    : ''
                                }`
                              : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-slate-500">
                            {row
                              ? new Date(row.updatedAtMs).toLocaleString('fa-IR')
                              : '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            {row ? (
                              <TactileButton
                                disabled={busyAction !== null}
                                onClick={() =>
                                  void handleAction(`reset-${stageOrder}`, () =>
                                    onResetProgress(detail.user.id, stageOrder),
                                  )
                                }
                                className="min-h-8 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                              >
                                ریست مرحله
                              </TactileButton>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Management Actions */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <TactileButton
                    disabled={busyAction !== null}
                    onClick={() =>
                      void handleAction('revoke', () =>
                        onRevokeSessions(detail.user.id),
                      )
                    }
                    className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB] disabled:opacity-50"
                  >
                    خروج از نشست‌های فعال ({detail.activeSessionCount})
                  </TactileButton>

                  <TactileButton
                    disabled={busyAction !== null || isSelf}
                    onClick={() =>
                      void handleAction('test-flag', () =>
                        onToggleTestFlag(detail.user.id, !detail.user.isTest),
                      )
                    }
                    className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1220] hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50"
                  >
                    {detail.user.isTest
                      ? 'تبدیل به دانشجوی عادی'
                      : 'علامت‌گذاری به‌عنوان تستی'}
                  </TactileButton>

                  <TactileButton
                    disabled={
                      busyAction !== null || detail.completions.length === 0
                    }
                    onClick={() => setConfirmResetAll(true)}
                    className="min-h-9 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                  >
                    ریست کل پیشرفت
                  </TactileButton>

                  {detail.user.isTest && !isSelf ? (
                    <TactileButton
                      disabled={busyAction !== null}
                      onClick={() => setConfirmDelete(true)}
                      className="min-h-9 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      حذف کاربر تستی
                    </TactileButton>
                  ) : null}
                </div>

                {confirmResetAll ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    <span>
                      آیا مطمئن هستید همهٔ مراحل تکمیل‌شدهٔ این دانشجو ریست شود؟
                    </span>
                    <div className="flex items-center gap-2">
                      <TactileButton
                        disabled={busyAction !== null}
                        onClick={() =>
                          void handleAction('reset-all', async () => {
                            await onResetProgress(detail.user.id)
                            setConfirmResetAll(false)
                          })
                        }
                        className="min-h-8 rounded-md bg-amber-700 px-3 py-1 text-xs font-bold text-white hover:bg-amber-800"
                      >
                        تأیید ریست کامل
                      </TactileButton>
                      <button
                        type="button"
                        onClick={() => setConfirmResetAll(false)}
                        className="min-h-8 rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-white"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                ) : null}

                {confirmDelete ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                    <span>
                      حذف این کاربر تستی غیرقابل بازگشت است. ادامه می‌دهید؟
                    </span>
                    <div className="flex items-center gap-2">
                      <TactileButton
                        disabled={busyAction !== null}
                        onClick={() =>
                          void handleAction('delete-user', async () => {
                            await onDeleteUser(detail.user.id)
                            setConfirmDelete(false)
                          })
                        }
                        className="min-h-8 rounded-md bg-red-600 px-3 py-1 text-xs font-bold text-white hover:bg-red-700"
                      >
                        حذف قطعی
                      </TactileButton>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="min-h-8 rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-white"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
