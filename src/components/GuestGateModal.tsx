import { useEffect, useId, useState, type FormEvent } from 'react'
import type { MajorCode, RegisterPayload, SignInResult } from '../services/api.ts'
import { SegmentedTabs, type SegmentedTabItem } from './ui/SegmentedTabs.tsx'
import { TactileButton } from './ui/TactileButton.tsx'

type GuestAuthMode = 'register' | 'login'

interface GuestGateModalProps {
  readonly open: boolean
  readonly targetStageOrder: number | null
  readonly onLogin: (email: string, password: string) => Promise<SignInResult>
  readonly onRegister: (payload: RegisterPayload) => Promise<SignInResult>
  readonly onClose: () => void
}

const TABS: readonly SegmentedTabItem<GuestAuthMode>[] = [
  { id: 'register', label: 'ثبت‌نام سریع' },
  { id: 'login', label: 'قبلاً حساب دارم (ورود)' },
]

const ENTRY_YEARS = [1398, 1399, 1400, 1401, 1402, 1403, 1404, 1405] as const

export function GuestGateModal({
  open,
  targetStageOrder,
  onLogin,
  onRegister,
  onClose,
}: GuestGateModalProps) {
  const emailId = useId()
  const passwordId = useId()
  const nameId = useId()
  const majorId = useId()
  const yearId = useId()

  const [mode, setMode] = useState<GuestAuthMode>('register')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [major, setMajor] = useState<MajorCode | ''>('')
  const [entryYear, setEntryYear] = useState<string>('')
  const [errorFa, setErrorFa] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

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
    setSubmitting(true)
    try {
      const res =
        mode === 'login'
          ? await onLogin(email, password)
          : await onRegister({
              email,
              password,
              displayName: displayName.trim() || undefined,
              major: major === '' ? null : major,
              entryYear: entryYear === '' ? null : Number(entryYear),
            })

      if (!res.ok) {
        setErrorFa(res.errorFa)
      } else {
        onClose()
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="باز کردن قفل مراحل ۲ تا ۸"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#0B1220] shadow-sm">
        <div aria-hidden="true" className="h-1 w-full bg-[#00629B]" />
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <h2 className="text-base font-extrabold text-[#0B1220]">
              باز کردن مرحلهٔ{' '}
              {targetStageOrder !== null ? targetStageOrder : '۲ تا ۸'}
            </h2>
            <TactileButton
              aria-label="بستن پنجره"
              onClick={onClose}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              بستن ✕
            </TactileButton>
          </div>

          <p className="mt-3 text-xs leading-[1.7] text-slate-600 sm:text-sm">
            در حالت مهمان فقط مرحلهٔ ۱ باز است. با ثبت‌نام یا ورود، مراحل ۲ تا
            ۸ باز می‌شوند و در صورت تکمیل مرحلهٔ ۱ امتیاز آن در سرور ثبت خواهد
            شد.
          </p>

          <div className="mt-3.5">
            <SegmentedTabs
              ariaLabel="ثبت‌نام یا ورود مهمان"
              items={TABS}
              value={mode}
              onChange={(next) => {
                setMode(next)
                setErrorFa(null)
              }}
              className="border-slate-200 bg-slate-100"
              pillClassName="bg-[#00629B]"
              activeTextClassName="text-white"
              inactiveTextClassName="text-slate-600"
            />
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor={emailId}
                className="mb-1 block text-xs font-semibold text-[#0B1220]"
              >
                آدرس جیمیل
              </label>
              <input
                id={emailId}
                type="email"
                required
                dir="ltr"
                spellCheck={false}
                placeholder="you@gmail.com…"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-[#0B1220] placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#00629B]"
              />
            </div>

            <div>
              <label
                htmlFor={passwordId}
                className="mb-1 block text-xs font-semibold text-[#0B1220]"
              >
                رمز عبور {mode === 'register' ? '(حداقل ۸ کاراکتر)' : ''}
              </label>
              <input
                id={passwordId}
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                dir="ltr"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-[#0B1220] placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#00629B]"
              />
            </div>

            {mode === 'register' ? (
              <>
                <div>
                  <label
                    htmlFor={nameId}
                    className="mb-1 block text-xs font-semibold text-[#0B1220]"
                  >
                    نام نمایشی (اختیاری)
                  </label>
                  <input
                    id={nameId}
                    type="text"
                    maxLength={40}
                    placeholder="نام برای جدول امتیازات…"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1220] placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#00629B]"
                  />
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={majorId}
                      className="mb-1 block text-xs font-semibold text-[#0B1220]"
                    >
                      رشته (اختیاری)
                    </label>
                    <select
                      id={majorId}
                      value={major}
                      onChange={(e) =>
                        setMajor(e.target.value as MajorCode | '')
                      }
                      className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
                    >
                      <option value="">مشخص نکنم</option>
                      <option value="ee">مهندسی برق</option>
                      <option value="ce">مهندسی کامپیوتر</option>
                      <option value="other">سایر</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor={yearId}
                      className="mb-1 block text-xs font-semibold text-[#0B1220]"
                    >
                      سال ورودی (اختیاری)
                    </label>
                    <select
                      id={yearId}
                      value={entryYear}
                      onChange={(e) => setEntryYear(e.target.value)}
                      className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
                    >
                      <option value="">نامشخص</option>
                      {ENTRY_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            ) : null}

            {errorFa ? (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
              >
                {errorFa}
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-2">
              <TactileButton
                type="button"
                onClick={onClose}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                ادامه به‌عنوان مهمان
              </TactileButton>
              <TactileButton
                type="submit"
                disabled={submitting}
                className="min-h-11 rounded-lg bg-[#00629B] px-4 py-2 text-xs font-bold text-white hover:bg-[#004E7C] disabled:opacity-50"
              >
                {submitting ? 'در حال ارسال…' : 'ورود و باز کردن مراحل'}
              </TactileButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
