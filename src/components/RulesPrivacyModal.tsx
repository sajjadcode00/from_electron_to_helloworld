import { useEffect, useState } from 'react'
import {
  CODE_GOLF_BONUS_POINTS,
  HINT_PENALTY_POINTS,
  MISTAKE_GRACE_COUNT,
  MISTAKE_PENALTY_POINTS,
  STAGE_BASE_SCORES,
} from '../engine/scoring.ts'
import { SegmentedTabs, type SegmentedTabItem } from './ui/SegmentedTabs.tsx'
import { TactileButton } from './ui/TactileButton.tsx'

type RulesTab = 'rules' | 'privacy'

interface RulesPrivacyModalProps {
  readonly open: boolean
  readonly initialTab?: RulesTab
  readonly onClose: () => void
}

const TAB_ITEMS: readonly SegmentedTabItem<RulesTab>[] = [
  { id: 'rules', label: 'قوانین امتیازدهی و راهنما' },
  { id: 'privacy', label: 'حریم خصوصی' },
]

const STAGE_TITLES_FA: Readonly<Record<number, string>> = {
  1: 'ولتاژ، مقاومت و LED',
  2: 'ترانزیستور MOSFET و معکوس‌گر',
  3: 'گیت‌های منطقی و همه‌کارگی NAND',
  4: 'جمع دودویی و Ripple Carry',
  5: 'حافظه، لچ SR و ثبات کلاک‌دار',
  6: 'واحد حساب و منطق ۸ بیتی (ALU)',
  7: 'مینی‌پردازندهٔ ۸ بیتی (Fetch/Execute)',
  8: 'اسمبلی، HELLO WORLD و Code Golf',
}

export function RulesPrivacyModal({
  open,
  initialTab = 'rules',
  onClose,
}: RulesPrivacyModalProps) {
  const [tab, setTab] = useState<RulesTab>(initialTab)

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
      aria-label="قوانین امتیازدهی و حریم خصوصی"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#0B1220] shadow-sm">
        <div aria-hidden="true" className="h-1 w-full bg-[#00629B]" />
        <div className="max-h-[85vh] overflow-y-auto p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <h2 className="text-lg font-extrabold text-[#0B1220]">
              قوانین مسابقه و حریم خصوصی
            </h2>
            <TactileButton
              aria-label="بستن قوانین و حریم خصوصی"
              onClick={onClose}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              بستن ✕
            </TactileButton>
          </div>

          <div className="mt-4">
            <SegmentedTabs
              ariaLabel="بخش‌های قوانین و حریم خصوصی"
              items={TAB_ITEMS}
              value={tab}
              onChange={setTab}
              className="border-slate-200 bg-slate-100"
              pillClassName="bg-[#00629B]"
              activeTextClassName="text-white"
              inactiveTextClassName="text-slate-600 hover:text-[#0B1220]"
            />
          </div>

          {tab === 'rules' ? (
            <div className="mt-5 space-y-4 text-xs leading-7 text-slate-700 sm:text-sm">
              <div className="border-s-2 border-[#00629B] bg-[#EEF6FB] px-4 py-3 text-[#0B1220]">
                <strong className="font-bold text-[#00629B]">
                  قانون رتبه‌بندی:
                </strong>{' '}
                بیشترین امتیاز کل — در صورت تساوی، کمترین زمان حل مجموع مراحل.
              </div>

              {/* Dynamic Base Score Table from src/engine/scoring.ts */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3 py-2 font-semibold">مرحله</th>
                      <th className="px-3 py-2 font-semibold">عنوان آزمایشگاه</th>
                      <th className="px-3 py-2 text-center font-semibold">
                        امتیاز پایه
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {Object.entries(STAGE_BASE_SCORES).map(([stageKey, base]) => {
                      const stageNum = Number(stageKey)
                      return (
                        <tr key={stageNum} className="bg-white">
                          <td
                            dir="ltr"
                            className="px-3 py-2 font-mono font-bold text-[#0B1220] tabular-nums"
                          >
                            0{stageNum}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-700">
                            {STAGE_TITLES_FA[stageNum]}
                          </td>
                          <td
                            dir="ltr"
                            className="px-3 py-2 text-center font-mono font-bold text-[#00629B] tabular-nums"
                          >
                            {base}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="font-bold text-[#047857]">پاداش‌ها (Bonuses)</div>
                  <ul className="mt-1.5 space-y-1 text-xs leading-6">
                    <li>
                      • پاداش دقت (+۱۵٪ امتیاز پایه): حل بدون راهنما یا رعایت
                      سقف بهینه گیت‌ها.
                    </li>
                    <li>
                      • پاداش سرعت: حل زیر{' '}
                      <span dir="ltr" className="font-mono font-bold">
                        60s
                      </span>{' '}
                      (<span dir="ltr" className="font-mono">+20</span>) یا زیر{' '}
                      <span dir="ltr" className="font-mono font-bold">
                        150s
                      </span>{' '}
                      (<span dir="ltr" className="font-mono">+10</span>).
                    </li>
                    <li>
                      • چالش گلفِ کد مرحلهٔ ۸:{' '}
                      <span dir="ltr" className="font-mono font-bold">
                        +{CODE_GOLF_BONUS_POINTS}
                      </span>{' '}
                      امتیاز ویژه.
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="font-bold text-amber-800">
                    جرایم و زمان‌سنج
                  </div>
                  <ul className="mt-1.5 space-y-1 text-xs leading-6">
                    <li>
                      • باز کردن هر راهنما:{' '}
                      <span dir="ltr" className="font-mono font-bold">
                        -{HINT_PENALTY_POINTS}
                      </span>{' '}
                      امتیاز.
                    </li>
                    <li>
                      • خطای اول در هر مرحله رایگان است (
                      <span dir="ltr" className="font-mono">
                        Grace = {MISTAKE_GRACE_COUNT}
                      </span>
                      )؛ پس از آن هر خطای قابل‌پیشگیری{' '}
                      <span dir="ltr" className="font-mono font-bold">
                        -{MISTAKE_PENALTY_POINTS}
                      </span>{' '}
                      امتیاز.
                    </li>
                    <li>
                      • امتیاز هیچ مرحله‌ای منفی یا صفر نمی‌شود (حداقل ۳۵٪ امتیاز
                      پایه).
                    </li>
                  </ul>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-xs leading-6 text-slate-600">
                <p>
                  <strong className="text-[#0B1220]">
                    مدل‌های ساده‌شدهٔ آموزشی:
                  </strong>{' '}
                  در مرحلهٔ ۱ از مدل خطی تکه‌ای دیود (
                  <span dir="ltr" className="font-mono">
                    Vf = 2.0 V
                  </span>
                  )، در مرحلهٔ ۲ از کلید ایده‌آل N-MOSFET بدون اثرات خازنی، و در
                  مرحلهٔ ۷ از معماری هاروارد آموزشی (به‌روزرسانی پرچم Zero در
                  دستورهای Load) استفاده شده است.
                </p>
                <p>
                  <strong className="text-[#0B1220]">
                    اعتبار ۴۸ ساعتهٔ نشست:
                  </strong>{' '}
                  برای امنیت حساب شما روی سیستم‌های مشترک دانشگاهی، هر نشست
                  ورود پس از ۴۸ ساعت به‌طور خودکار منقضی می‌شود.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-3 text-xs leading-7 text-slate-700 sm:text-sm">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="font-bold text-[#0B1220]">
                  چه داده‌هایی ذخیره می‌شود؟
                </h3>
                <ul className="mt-1.5 space-y-1 text-xs leading-6">
                  <li>
                    • هنگام ورود با حساب{' '}
                    <span dir="ltr" className="font-mono">
                      Google
                    </span>
                    ، فقط اطلاعات پایهٔ هویتی (ایمیل تأییدشده، نام و در صورت وجود
                    تصویر پروفایل) صرفاً برای ورود و نمایش در جدول امتیازات
                    دریافت می‌شود.
                  </li>
                  <li>
                    • این سامانه هیچ دسترسی‌ای به رمز عبور{' '}
                    <span dir="ltr" className="font-mono">
                      Google
                    </span>
                    ، صندوق ایمیل،{' '}
                    <span dir="ltr" className="font-mono">
                      Drive
                    </span>{' '}
                    یا مخاطبین شما ندارد و رمز عبوری برای دانشجویان ذخیره نمی‌شود.
                  </li>
                  <li>
                    • در صورت انتخاب اختیاری شما: نام مستعار، رشته تحصیلی و سال
                    ورودی، به‌همراه امتیاز و زمان حل مراحل ذخیره می‌گردد.
                  </li>
                  <li>
                    • اطلاعات نشست در کوکی امن مرورگر نگهداری شده و برای حفظ
                    امنیت پس از ۴۸ ساعت به‌طور خودکار منقضی می‌شود.
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="font-bold text-[#0B1220]">
                  نمایش عمومی در جدول امتیازات
                </h3>
                <p className="mt-1 text-xs leading-6">
                  ایمیل شما هرگز به‌صورت کامل در جدول عمومی نمایش داده نمی‌شود و
                  به شکل پوشانده‌شده (مثلاً{' '}
                  <span dir="ltr" className="font-mono font-semibold">
                    saj***@gmail.com
                  </span>
                  ) همراه با نام نمایشی نشان داده می‌شود.
                </p>
              </div>

              <div className="border-s-2 border-[#10B981] bg-[#ECFDF5] px-4 py-3 text-xs leading-6 text-[#065F46]">
                این سامانه هیچ ابزار ردیابی تبلیغاتی، اسکریپت خارجی یا سرویس
                شخص ثالثی ندارد و داده‌ها صرفاً برای برگزاری مسابقه و گزارش‌های
                انجمن علمی IEEE و انجمن‌های برق و کامپیوتر دانشگاه شهید مدنی
                آذربایجان استفاده می‌شود.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default RulesPrivacyModal
