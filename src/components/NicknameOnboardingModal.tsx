import { useId, useState, type FormEvent } from 'react'
import type {
  AuthUser,
  MajorCode,
  ProfileUpdatePayload,
} from '../services/api.ts'
import { TactileButton } from './ui/TactileButton.tsx'
import { UserAvatar } from './ui/UserAvatar.tsx'

interface NicknameOnboardingModalProps {
  readonly open: boolean
  readonly user: AuthUser
  readonly onComplete: (payload: ProfileUpdatePayload) => Promise<void>
}

const ENTRY_YEARS = [1398, 1399, 1400, 1401, 1402, 1403, 1404, 1405] as const

export function NicknameOnboardingModal({
  open,
  user,
  onComplete,
}: NicknameOnboardingModalProps) {
  const nicknameId = useId()
  const majorId = useId()
  const yearId = useId()

  const [nickname, setNickname] = useState('')
  const [major, setMajor] = useState<MajorCode | ''>(user.major ?? '')
  const [entryYear, setEntryYear] = useState<string>(
    user.entryYear ? String(user.entryYear) : '',
  )
  const [submitting, setSubmitting] = useState(false)
  const [errorFa, setErrorFa] = useState<string | null>(null)

  if (!open) {
    return null
  }

  const fallbackGoogleName = user.googleName?.trim() || user.displayName

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setErrorFa(null)
    setSubmitting(true)
    try {
      await onComplete({
        displayName: nickname.trim() || fallbackGoogleName,
        major: major === '' ? null : major,
        entryYear: entryYear === '' ? null : Number(entryYear),
        markOnboardingComplete: true,
      })
    } catch (err) {
      setErrorFa(
        err instanceof Error
          ? err.message
          : 'ذخیرهٔ اطلاعات ناموفق بود؛ لطفاً دوباره تلاش کنید.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleSkip = async () => {
    setErrorFa(null)
    setSubmitting(true)
    try {
      await onComplete({
        markOnboardingComplete: true,
      })
    } catch (err) {
      setErrorFa(
        err instanceof Error
          ? err.message
          : 'خطا در ثبت وضعیت ورود؛ لطفاً دوباره تلاش کنید.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="تنظیم نام مستعار و مشخصات"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#0B1220] shadow-sm">
        <div aria-hidden="true" className="h-1 w-full bg-[#00629B]" />
        <div className="p-5 sm:p-6">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <UserAvatar
              src={user.avatarUrl}
              name={fallbackGoogleName}
              size="md"
            />
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#0B1220]">
                خوش آمدید! تنظیم نام در جدول امتیازات
              </h2>
              <p
                dir="ltr"
                className="mt-0.5 truncate font-mono text-xs text-slate-500"
              >
                {user.email}
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor={nicknameId}
                className="mb-1.5 block text-xs font-semibold text-[#0B1220]"
              >
                نام مستعار (اختیاری)
              </label>
              <input
                id={nicknameId}
                type="text"
                maxLength={40}
                placeholder={`اگر خالی بگذارید «${fallbackGoogleName}» نمایش داده می‌شود`}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1220] placeholder:text-xs placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#00629B]"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={majorId}
                  className="mb-1.5 block text-xs font-semibold text-[#0B1220]"
                >
                  رشته تحصیلی (اختیاری)
                </label>
                <select
                  id={majorId}
                  value={major}
                  onChange={(e) => setMajor(e.target.value as MajorCode | '')}
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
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
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
                >
                  <option value="">مشخص نشده</option>
                  {ENTRY_YEARS.map((y) => (
                    <option key={y} value={y}>
                      ورودی {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {errorFa ? (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
              >
                {errorFa}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <TactileButton
                type="button"
                disabled={submitting}
                onClick={() => void handleSkip()}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                رد شدن
              </TactileButton>
              <TactileButton
                type="submit"
                disabled={submitting}
                className="min-h-11 rounded-lg bg-[#00629B] px-5 py-2 text-xs font-bold text-white hover:bg-[#004E7C] disabled:opacity-50"
              >
                {submitting ? 'در حال ذخیره…' : 'ذخیره و شروع'}
              </TactileButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default NicknameOnboardingModal
