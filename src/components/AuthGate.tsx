import { useId, useState, type FormEvent } from 'react'
import { BrandLogos } from './BrandLogos.tsx'
import { TactileButton } from './ui/TactileButton.tsx'

interface AuthGateProps {
  readonly expiredNotice: boolean
  readonly onSignInGmail: (
    email: string,
    displayName: string,
    password: string,
  ) => Promise<{ readonly ok: true } | { readonly ok: false; readonly errorFa: string }>
  readonly onEnterGuest: () => Promise<void>
}

export function AuthGate({
  expiredNotice,
  onSignInGmail,
  onEnterGuest,
}: AuthGateProps) {
  const emailId = useId()
  const nameId = useId()
  const passwordId = useId()

  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [errorFa, setErrorFa] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorFa(null)
    setSubmitting(true)
    try {
      const res = await onSignInGmail(email, displayName, password)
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
              IEEE Portal
            </span>
          </div>

          <div className="mt-6">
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
              برای دسترسی کامل به هر ۸ مرحله، ثبت امتیاز و جدول رتبه‌بندی با
              جیمیل وارد شوید — یا به‌صورت مهمان مرحلهٔ ۱ را تجربه کنید.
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

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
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
                dir="ltr"
                placeholder="you@gmail.com…"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-[#0B1220] placeholder:text-slate-400 focus-visible:border-[#00629B] focus-visible:outline-2 focus-visible:outline-[#00629B]"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={nameId}
                  className="mb-1.5 block text-xs font-semibold text-[#0B1220]"
                >
                  نام نمایشی (اختیاری)
                </label>
                <input
                  id={nameId}
                  name="displayName"
                  type="text"
                  maxLength={32}
                  placeholder="مثلاً: سجاد…"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1220] placeholder:text-slate-400 focus-visible:border-[#00629B] focus-visible:outline-2 focus-visible:outline-[#00629B]"
                />
              </div>

              <div>
                <label
                  htmlFor={passwordId}
                  className="mb-1.5 block text-xs font-semibold text-[#0B1220]"
                >
                  رمز عبور (پیش‌نمایش گام ۵D)
                </label>
                <input
                  id={passwordId}
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="اختیاری در حالت محلی…"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1220] placeholder:text-slate-400 focus-visible:border-[#00629B] focus-visible:outline-2 focus-visible:outline-[#00629B]"
                />
              </div>
            </div>

            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-6 text-slate-600">
              حالت محلی: نشست شما با اعتبار ۴۸ ساعته روی این دستگاه ذخیره می‌شود
              و هیچ رمز عبوری در حافظه نگهداری نمی‌گردد (احراز هویت کامل در
              اتصال SQLite گام ۵D فعال می‌شود).
            </p>

            {errorFa ? (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700"
              >
                {errorFa}
              </div>
            ) : null}

            <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
              <TactileButton
                type="submit"
                disabled={submitting}
                className="min-h-11 flex-1 rounded-lg bg-[#00629B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#004E7C] disabled:opacity-50"
              >
                <span>ورود با جیمیل</span>
              </TactileButton>

              <TactileButton
                type="button"
                onClick={() => void onEnterGuest()}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB]"
              >
                <span>ورود به‌عنوان مهمان (مرحلهٔ ۱)</span>
              </TactileButton>
            </div>
          </form>
        </div>
      </section>
    </div>
  )
}
