import { useId, useState, type FormEvent } from 'react'
import type { MajorCode, RegisterPayload, SignInResult } from '../services/api.ts'
import { BrandLogos } from './BrandLogos.tsx'
import { SegmentedTabs, type SegmentedTabItem } from './ui/SegmentedTabs.tsx'
import { TactileButton } from './ui/TactileButton.tsx'

type AuthMode = 'login' | 'register'

interface AuthGateProps {
  readonly expiredNotice: boolean
  readonly networkErrorFa: string | null
  readonly isLocalMock: boolean
  readonly onLogin: (email: string, password: string) => Promise<SignInResult>
  readonly onRegister: (payload: RegisterPayload) => Promise<SignInResult>
  readonly onEnterGuest: () => Promise<void>
  readonly onOpenRulesPrivacy: (tab?: 'rules' | 'privacy') => void
  readonly onRetryConnection: () => void
}

const AUTH_TABS: readonly SegmentedTabItem<AuthMode>[] = [
  { id: 'login', label: 'ورود' },
  { id: 'register', label: 'ثبت‌نام' },
]

const ENTRY_YEARS = [1398, 1399, 1400, 1401, 1402, 1403, 1404, 1405] as const

export function AuthGate({
  expiredNotice,
  networkErrorFa,
  isLocalMock,
  onLogin,
  onRegister,
  onEnterGuest,
  onOpenRulesPrivacy,
  onRetryConnection,
}: AuthGateProps) {
  const emailId = useId()
  const passwordId = useId()
  const nameId = useId()
  const majorId = useId()
  const yearId = useId()

  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [major, setMajor] = useState<MajorCode | ''>('')
  const [entryYear, setEntryYear] = useState<string>('')
  const [errorFa, setErrorFa] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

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
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8 sm:px-6">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Crisp IEEE Blue top accent bar */}
        <div aria-hidden="true" className="h-1 w-full bg-[#00629B]" />

        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <BrandLogos variant="header" />
            <span
              dir="ltr"
              translate="no"
              className="font-mono text-xs font-medium text-slate-500"
            >
              IEEE ASMU Lab
            </span>
          </div>

          <div className="mt-5">
            <h1 className="text-2xl font-extrabold text-[#0B1220] sm:text-3xl">
              آزمایشگاه{' '}
              <span
                dir="ltr"
                translate="no"
                className="font-mono text-[#00629B]"
              >
                Hello World
              </span>
            </h1>
            <p className="mt-2 text-sm leading-[1.75] text-slate-600">
              برای دسترسی به هر ۸ مرحله، ثبت امتیاز رسمی و جدول رتبه‌بندی با
              حساب جیمیل وارد شوید — یا به‌صورت مهمان مرحلهٔ ۱ را امتحان کنید.
            </p>
          </div>

          {expiredNotice ? (
            <div
              role="alert"
              className="mt-4 border-s-2 border-amber-600 bg-amber-50 px-4 py-3 text-xs font-semibold leading-6 text-amber-950"
            >
              برای امنیت حساب، نشست شما پس از ۲ روز منقضی شد. لطفاً دوباره
              وارد شوید.
            </div>
          ) : null}

          {networkErrorFa ? (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-2 border-s-2 border-red-600 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800"
            >
              <span>{networkErrorFa}</span>
              <TactileButton
                type="button"
                onClick={onRetryConnection}
                className="min-h-9 rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                تلاش مجدد
              </TactileButton>
            </div>
          ) : null}

          <div className="mt-5">
            <SegmentedTabs
              ariaLabel="ورود یا ثبت‌نام"
              items={AUTH_TABS}
              value={mode}
              onChange={(next) => {
                setMode(next)
                setErrorFa(null)
              }}
              className="border-slate-200 bg-slate-100"
              pillClassName="bg-[#00629B]"
              activeTextClassName="text-white"
              inactiveTextClassName="text-slate-600 hover:text-[#0B1220]"
            />
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor={emailId}
                className="mb-1.5 block text-xs font-semibold text-[#0B1220]"
              >
                آدرس جیمیل
              </label>
              <input
                id={emailId}
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                required
                dir="ltr"
                placeholder="you@gmail.com…"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-[#0B1220] placeholder:text-slate-400 focus-visible:border-[#00629B] focus-visible:outline-2 focus-visible:outline-[#00629B]"
              />
            </div>

            <div>
              <label
                htmlFor={passwordId}
                className="mb-1.5 block text-xs font-semibold text-[#0B1220]"
              >
                رمز عبور {mode === 'register' ? '(حداقل ۸ کاراکتر)' : ''}
              </label>
              <div className="relative">
                <input
                  id={passwordId}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  dir="ltr"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white py-2 pl-3.5 pr-12 font-mono text-sm text-[#0B1220] placeholder:text-slate-400 focus-visible:border-[#00629B] focus-visible:outline-2 focus-visible:outline-[#00629B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={
                    showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'
                  }
                  className="absolute inset-y-0 right-1 my-1 inline-flex min-w-10 items-center justify-center rounded-md px-2 text-slate-500 hover:bg-slate-100 hover:text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
                >
                  {showPassword ? (
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {mode === 'register' ? (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <label
                    htmlFor={nameId}
                    className="mb-1 block text-xs font-semibold text-[#0B1220]"
                  >
                    نام نمایشی (اختیاری — پیشنهادی برای جدول امتیازات)
                  </label>
                  <input
                    id={nameId}
                    name="displayName"
                    type="text"
                    maxLength={40}
                    placeholder="مثلاً: سجاد…"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1220] placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#00629B]"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={majorId}
                      className="mb-1 block text-xs font-semibold text-[#0B1220]"
                    >
                      رشته تحصیلی (اختیاری)
                    </label>
                    <select
                      id={majorId}
                      value={major}
                      onChange={(e) =>
                        setMajor(e.target.value as MajorCode | '')
                      }
                      className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1220] focus-visible:outline-2 focus-visible:outline-[#00629B]"
                    >
                      <option value="">ترجیح می‌دهم مشخص نکنم</option>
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
                      <option value="">مشخص نشده</option>
                      {ENTRY_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ) : null}

            {isLocalMock ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs leading-6 text-slate-600">
                حالت پیش‌نمایش محلی فعال است (اطلاعات فقط روی همین دستگاه ذخیره می‌شود).
              </p>
            ) : null}

            {errorFa ? (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
              >
                {errorFa}
              </div>
            ) : null}

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
              <TactileButton
                type="submit"
                disabled={submitting}
                className="min-h-11 flex-1 rounded-lg bg-[#00629B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#004E7C] disabled:opacity-50"
              >
                <span>
                  {submitting
                    ? 'لطفاً صبر کنید…'
                    : mode === 'login'
                      ? 'ورود به آزمایشگاه'
                      : 'ساخت حساب و شروع'}
                </span>
              </TactileButton>

              <TactileButton
                type="button"
                onClick={() => void onEnterGuest()}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB]"
              >
                <span>ورود به‌عنوان مهمان (فقط مرحلهٔ ۱)</span>
              </TactileButton>
            </div>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-3.5 text-xs text-slate-500">
            <span>اعتبار نشست: ۴۸ ساعت</span>
            <button
              type="button"
              onClick={() => onOpenRulesPrivacy('rules')}
              className="min-h-9 rounded-md px-2 py-1 font-semibold text-[#00629B] hover:bg-[#EEF6FB] focus-visible:outline-2 focus-visible:outline-[#00629B]"
            >
              قوانین و حریم خصوصی
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
