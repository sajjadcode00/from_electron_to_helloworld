import { useEffect, useId, useState, type FormEvent } from 'react'
import type { AuthUser, MajorCode, ProfileUpdatePayload } from '../services/api.ts'
import { TactileButton } from './ui/TactileButton.tsx'
import { UserAvatar } from './ui/UserAvatar.tsx'

interface ProfileModalProps {
  readonly open: boolean
  readonly user: AuthUser
  readonly onSave: (payload: ProfileUpdatePayload) => Promise<void>
  readonly onClose: () => void
}

const ENTRY_YEARS = [1398, 1399, 1400, 1401, 1402, 1403, 1404, 1405] as const

export function ProfileModal({
  open,
  user,
  onSave,
  onClose,
}: ProfileModalProps) {
  const nameId = useId()
  const majorId = useId()
  const yearId = useId()

  const [displayName, setDisplayName] = useState(user.displayName)
  const [major, setMajor] = useState<MajorCode | ''>(user.major ?? '')
  const [entryYear, setEntryYear] = useState<string>(
    user.entryYear ? String(user.entryYear) : '',
  )
  const [saving, setSaving] = useState(false)
  const [errorFa, setErrorFa] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorFa(null)
    setSaved(false)
    setSaving(true)
    try {
      const fallbackName =
        user.googleName?.trim() || user.email.split('@')[0] || user.displayName
      await onSave({
        displayName: displayName.trim() || fallbackName,
        major: major === '' ? null : major,
        entryYear: entryYear === '' ? null : Number(entryYear),
      })
      setSaved(true)
      window.setTimeout(() => {
        onClose()
      }, 650)
    } catch (err) {
      setErrorFa(
        err instanceof Error
          ? err.message
          : 'ذخیرهٔ پروفایل با خطا مواجه شد؛ دوباره تلاش کنید.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ویرایش پروفایل کاربری"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#0B1220] shadow-sm">
        <div aria-hidden="true" className="h-1 w-full bg-[#00629B]" />
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex min-w-0 items-center gap-3">
              <UserAvatar
                src={user.avatarUrl}
                name={user.displayName}
                size="md"
              />
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-[#0B1220]">
                  پروفایل دانشجو
                </h2>
                <p dir="ltr" className="mt-0.5 truncate font-mono text-xs text-slate-500">
                  {user.email}
                </p>
                <span className="mt-1 inline-block rounded bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                  تأییدشده توسط Google
                </span>
              </div>
            </div>
            <TactileButton
              aria-label="بستن پروفایل"
              onClick={onClose}
              className="min-h-10 shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              بستن ✕
            </TactileButton>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor={nameId}
                className="mb-1.5 block text-xs font-semibold text-[#0B1220]"
              >
                نام مستعار در جدول امتیازات و کارت اتمام (اختیاری)
              </label>
              <input
                id={nameId}
                type="text"
                maxLength={40}
                placeholder={user.googleName || user.displayName}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
              />
            </div>

            <div>
              <label
                htmlFor={majorId}
                className="mb-1.5 block text-xs font-semibold text-[#0B1220]"
              >
                رشتهٔ تحصیلی (اختیاری)
              </label>
              <select
                id={majorId}
                value={major}
                onChange={(e) => setMajor(e.target.value as MajorCode | '')}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
              >
                <option value="">ترجیح می‌دهم مشخص نکنم</option>
                <option value="ee">مهندسی برق</option>
                <option value="ce">مهندسی کامپیوتر</option>
                <option value="other">سایر رشته‌ها</option>
              </select>
            </div>

            <div>
              <label
                htmlFor={yearId}
                className="mb-1.5 block text-xs font-semibold text-[#0B1220]"
              >
                سال ورودی (اختیاری)
              </label>
              <select
                id={yearId}
                value={entryYear}
                onChange={(e) => setEntryYear(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
              >
                <option value="">مشخص نشده</option>
                {ENTRY_YEARS.map((y) => (
                  <option key={y} value={y}>
                    ورودی {y}
                  </option>
                ))}
              </select>
            </div>

            {errorFa ? (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
              >
                {errorFa}
              </div>
            ) : null}

            {saved ? (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-[#ECFDF5] px-3 py-2 text-xs font-semibold text-[#047857]"
              >
                تغییرات با موفقیت ذخیره شد ✓
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <TactileButton
                type="button"
                onClick={onClose}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                انصراف
              </TactileButton>
              <TactileButton
                type="submit"
                disabled={saving}
                className="min-h-11 rounded-lg bg-[#00629B] px-5 py-2 text-xs font-bold text-white hover:bg-[#004E7C] disabled:opacity-50"
              >
                {saving ? 'در حال ذخیره…' : 'ذخیرهٔ پروفایل'}
              </TactileButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default ProfileModal
