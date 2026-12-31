import { useEffect } from 'react'
import { GoogleMarkIcon } from './AuthGate.tsx'
import { TactileButton } from './ui/TactileButton.tsx'

interface GuestGateModalProps {
  readonly open: boolean
  readonly targetStageOrder: number | null
  readonly googleAuthEnabled: boolean
  readonly isLocalMock: boolean
  readonly onGoogleSignIn: (targetStageOrder: number | null) => void
  readonly onClose: () => void
}

export function GuestGateModal({
  open,
  targetStageOrder,
  googleAuthEnabled,
  isLocalMock,
  onGoogleSignIn,
  onClose,
}: GuestGateModalProps) {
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

          <p className="mt-3 text-xs leading-[1.75] text-slate-600 sm:text-sm">
            در حالت مهمان فقط مرحلهٔ ۱ باز است. با ورود از طریق حساب Google،
            مراحل ۲ تا ۸ باز می‌شوند و در صورت تکمیل مرحلهٔ ۱، امتیاز آن به‌صورت
            خودکار در جدول رتبه‌بندی ثبت خواهد شد.
          </p>

          {!googleAuthEnabled && !isLocalMock ? (
            <div
              role="status"
              className="mt-3 border-s-2 border-amber-500 bg-amber-50 px-3.5 py-2.5 text-xs leading-6 text-amber-950"
            >
              ورود با حساب Google هنوز روی این سرور پیکربندی نشده است.
            </div>
          ) : null}

          <div className="mt-5 flex flex-col gap-2.5">
            <TactileButton
              type="button"
              disabled={!googleAuthEnabled && !isLocalMock}
              onClick={() => onGoogleSignIn(targetStageOrder)}
              className="flex min-h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-[#0B1220] hover:border-[#00629B] hover:bg-[#EEF6FB] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
            >
              <GoogleMarkIcon />
              <span>ورود با حساب Google</span>
            </TactileButton>

            <TactileButton
              type="button"
              onClick={onClose}
              className="min-h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              ادامه به‌عنوان مهمان
            </TactileButton>
          </div>
        </div>
      </div>
    </div>
  )
}
