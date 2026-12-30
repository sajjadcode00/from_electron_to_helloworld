import { useEffect, useId, useState, type FormEvent } from 'react'
import { TactileButton } from './ui/TactileButton.tsx'

interface GuestGateModalProps {
  readonly open: boolean
  readonly targetStageOrder: number | null
  readonly onSignInGmail: (
    email: string,
    displayName: string,
    password: string,
  ) => Promise<{ readonly ok: true } | { readonly ok: false; readonly errorFa: string }>
  readonly onClose: () => void
}

export function GuestGateModal({
  open,
  targetStageOrder,
  onSignInGmail,
  onClose,
}: GuestGateModalProps) {
  const emailId = useId()
  const nameId = useId()

  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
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
      const res = await onSignInGmail(email, displayName, '')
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
              className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              بستن ✕
            </TactileButton>
          </div>

          <p className="mt-3 text-xs leading-[1.7] text-slate-600 sm:text-sm">
            در حالت مهمان فقط مرحلهٔ ۱ باز است. با وارد کردن جیمیل، مراحل ۲ تا
            ۸ باز می‌شوند و امتیاز و پیشرفت مرحلهٔ ۱ شما نیز منتقل خواهد شد.
          </p>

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
                htmlFor={nameId}
                className="mb-1 block text-xs font-semibold text-[#0B1220]"
              >
                نام نمایشی (اختیاری)
              </label>
              <input
                id={nameId}
                type="text"
                maxLength={32}
                placeholder="نام برای جدول امتیازات…"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1220] placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#00629B]"
              />
            </div>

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
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                ادامه به‌عنوان مهمان
              </TactileButton>
              <TactileButton
                type="submit"
                disabled={submitting}
                className="min-h-10 rounded-lg bg-[#00629B] px-4 py-2 text-xs font-bold text-white hover:bg-[#004E7C] disabled:opacity-50"
              >
                ورود و باز کردن مراحل
              </TactileButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
