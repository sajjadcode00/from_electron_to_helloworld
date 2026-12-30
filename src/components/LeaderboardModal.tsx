import { useEffect, useId, useState, type FormEvent } from 'react'
import { formatDurationMmSs } from '../engine/scoring.ts'
import type { LeaderboardEntry } from '../services/api.ts'
import { TactileButton } from './ui/TactileButton.tsx'

interface LeaderboardModalProps {
  readonly open: boolean
  readonly entries: readonly LeaderboardEntry[]
  readonly totalStages: number
  readonly isLocalMock: boolean
  readonly isGuest: boolean
  readonly currentDisplayName: string
  readonly onUpdateDisplayName: (nextName: string) => Promise<void>
  readonly onClose: () => void
}

export function LeaderboardModal({
  open,
  entries,
  totalStages,
  isLocalMock,
  isGuest,
  currentDisplayName,
  onUpdateDisplayName,
  onClose,
}: LeaderboardModalProps) {
  const displayNameId = useId()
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
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#0B1220] shadow-sm">
        <div aria-hidden="true" className="h-1 w-full bg-[#00629B]" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1220]">
                منوی امتیازات آزمایشگاه
              </h2>
              <p className="mt-1 text-xs font-medium text-[#00629B]">
                رتبه‌بندی: بیشترین امتیاز — در صورت تساوی، کمترین زمان
              </p>
            </div>
            <TactileButton
              aria-label="بستن منوی امتیازات"
              onClick={onClose}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              بستن ✕
            </TactileButton>
          </div>

          {isLocalMock ? (
            <div className="mt-3 border-s-2 border-[#00629B] bg-[#EEF6FB] px-3.5 py-2.5 text-xs leading-6 text-[#0B1220]">
              حالت پیش‌نمایش محلی — با اتصال سرور SQLite در مرحلهٔ بعد، امتیازات
              بین همهٔ کاربران همگام می‌شود.
            </div>
          ) : null}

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
                  maxLength={32}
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

          {/* Editorial Ranked Table */}
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            {entries.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-500">
                هنوز رکوردی در جدول محلی ثبت نشده است — با جیمیل وارد شوید و
                اولین مرحله را تکمیل کنید.
              </div>
            ) : (
              <table className="w-full border-collapse text-right text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2.5 text-center font-semibold">
                      رتبه
                    </th>
                    <th className="px-3 py-2.5 font-semibold">نام نمایشی</th>
                    <th className="px-3 py-2.5 font-semibold">ایمیل</th>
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
                    const rank = idx + 1
                    const rankLabel = String(rank).padStart(2, '0')
                    const topMarkerClass =
                      rank === 1
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : rank === 2
                          ? 'border-slate-300 bg-slate-100 text-slate-700'
                          : rank === 3
                            ? 'border-orange-300 bg-orange-50 text-orange-800'
                            : 'border-slate-200 bg-white text-slate-500'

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
                        <td className="px-3 py-3 font-bold text-[#0B1220]">
                          <span>{entry.displayName}</span>
                          {entry.isCurrentUser ? (
                            <span className="mr-1.5 rounded bg-[#00629B]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#00629B]">
                              شما
                            </span>
                          ) : null}
                        </td>
                        <td
                          dir="ltr"
                          className="px-3 py-3 font-mono text-xs text-slate-500"
                        >
                          {entry.maskedEmail}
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
