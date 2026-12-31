import { useId, useState, type FormEvent } from 'react'
import type { SignInResult } from '../services/api.ts'
import { BrandLogos } from './BrandLogos.tsx'
import { TactileButton } from './ui/TactileButton.tsx'

interface AuthGateProps {
  readonly expiredNotice: boolean
  readonly authErrorFa: string | null
  readonly networkErrorFa: string | null
  readonly googleAuthEnabled: boolean
  readonly adminPasswordLoginEnabled: boolean
  readonly isLocalMock: boolean
  readonly onGoogleSignIn: () => void
  readonly onAdminLogin: (
    email: string,
    password: string,
  ) => Promise<SignInResult>
  readonly onEnterGuest: () => Promise<void>
  readonly onOpenRulesPrivacy: (tab?: 'rules' | 'privacy') => void
  readonly onRetryConnection: () => void
}

export function GoogleMarkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  )
}

export function AuthGate({
  expiredNotice,
  authErrorFa,
  networkErrorFa,
  googleAuthEnabled,
  adminPasswordLoginEnabled,
  isLocalMock,
  onGoogleSignIn,
  onAdminLogin,
  onEnterGuest,
  onOpenRulesPrivacy,
  onRetryConnection,
}: AuthGateProps) {
  const emailId = useId()
  const passwordId = useId()

  const [adminModalOpen, setAdminModalOpen] = useState(false)
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [adminErrorFa, setAdminErrorFa] = useState<string | null>(null)
  const [submittingAdmin, setSubmittingAdmin] = useState(false)

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setAdminErrorFa(null)
    setSubmittingAdmin(true)
    try {
      const res = await onAdminLogin(adminEmail, adminPassword)
      if (!res.ok) {
        setAdminErrorFa(res.errorFa)
      } else {
        setAdminModalOpen(false)
      }
    } finally {
      setSubmittingAdmin(false)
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
              سفر مهندسی ۸ مرحله‌ای از قانون اهم تا اجرای برنامه روی پردازندهٔ ۸
              بیتی — با حساب Google وارد شوید یا مرحلهٔ ۱ را به‌صورت مهمان
              امتحان کنید.
            </p>
          </div>

          {expiredNotice ? (
            <div
              role="alert"
              className="mt-4 border-s-2 border-amber-600 bg-amber-50 px-4 py-3 text-xs font-semibold leading-6 text-amber-950"
            >
              برای امنیت حساب، نشست شما پس از ۲ روز منقضی شد. لطفاً دوباره با
              حساب Google وارد شوید.
            </div>
          ) : null}

          {authErrorFa ? (
            <div
              role="alert"
              className="mt-4 border-s-2 border-red-600 bg-red-50 px-4 py-3 text-xs font-semibold leading-6 text-red-800"
            >
              {authErrorFa}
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

          {!googleAuthEnabled && !isLocalMock ? (
            <div
              role="status"
              className="mt-4 border-s-2 border-amber-500 bg-amber-50/80 px-4 py-3 text-xs leading-6 text-amber-950"
            >
              ورود با حساب Google هنوز روی این سرور پیکربندی نشده است. فعلاً
              می‌توانید مرحلهٔ ۱ را به‌صورت مهمان آزمایش کنید.
            </div>
          ) : null}

          {isLocalMock ? (
            <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs leading-6 text-slate-600">
              حالت پیش‌نمایش محلی فعال است (اطلاعات فقط روی همین دستگاه ذخیره
              می‌شود).
            </p>
          ) : null}

          <div className="mt-6 space-y-3">
            <TactileButton
              type="button"
              disabled={!googleAuthEnabled && !isLocalMock}
              onClick={onGoogleSignIn}
              className="flex min-h-12 w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <GoogleMarkIcon />
              <span>ورود با حساب Google</span>
            </TactileButton>

            <TactileButton
              type="button"
              onClick={() => void onEnterGuest()}
              className="min-h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-[#00629B]/40 hover:bg-white hover:text-[#0B1220]"
            >
              ورود به‌عنوان مهمان (فقط مرحلهٔ ۱)
            </TactileButton>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenRulesPrivacy('rules')}
                className="font-semibold text-[#00629B] hover:underline focus-visible:outline-2 focus-visible:outline-[#00629B]"
              >
                قوانین امتیازدهی
              </button>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <button
                type="button"
                onClick={() => onOpenRulesPrivacy('privacy')}
                className="font-semibold text-slate-600 hover:text-[#00629B] hover:underline focus-visible:outline-2 focus-visible:outline-[#00629B]"
              >
                حریم خصوصی
              </button>
            </div>

            {adminPasswordLoginEnabled ? (
              <button
                type="button"
                onClick={() => {
                  setAdminErrorFa(null)
                  setAdminModalOpen(true)
                }}
                className="text-[11px] font-medium text-slate-400 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-[#00629B]"
              >
                ورود مدیر
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {adminModalOpen && adminPasswordLoginEnabled ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ورود مدیر سامانه"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAdminModalOpen(false)
          }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#0B1220] shadow-sm">
            <div aria-hidden="true" className="h-1 w-full bg-[#00629B]" />
            <div className="p-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="text-sm font-extrabold text-[#0B1220]">
                  ورود مدیر سامانه
                </h2>
                <button
                  type="button"
                  onClick={() => setAdminModalOpen(false)}
                  className="rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
                >
                  بستن ✕
                </button>
              </div>

              <form
                onSubmit={(e) => void handleAdminSubmit(e)}
                className="mt-4 space-y-3"
              >
                <div>
                  <label
                    htmlFor={emailId}
                    className="mb-1 block text-xs font-semibold text-[#0B1220]"
                  >
                    ایمیل مدیر
                  </label>
                  <input
                    id={emailId}
                    type="email"
                    required
                    dir="ltr"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@gmail.com"
                    className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#0B1220]"
                  />
                </div>

                <div>
                  <label
                    htmlFor={passwordId}
                    className="mb-1 block text-xs font-semibold text-[#0B1220]"
                  >
                    رمز عبور
                  </label>
                  <input
                    id={passwordId}
                    type="password"
                    required
                    dir="ltr"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="••••••••"
                    className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#0B1220]"
                  />
                </div>

                {adminErrorFa ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
                  >
                    {adminErrorFa}
                  </div>
                ) : null}

                <div className="flex justify-end gap-2 pt-1">
                  <TactileButton
                    type="button"
                    onClick={() => setAdminModalOpen(false)}
                    className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600"
                  >
                    انصراف
                  </TactileButton>
                  <TactileButton
                    type="submit"
                    disabled={submittingAdmin}
                    className="min-h-10 rounded-lg bg-[#00629B] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#004E7C] disabled:opacity-50"
                  >
                    {submittingAdmin ? 'در حال بررسی…' : 'ورود'}
                  </TactileButton>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
