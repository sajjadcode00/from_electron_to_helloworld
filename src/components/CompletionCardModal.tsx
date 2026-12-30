import { useEffect, useId, useRef, useState } from 'react'
import type { StageDefinition } from '../content/schema.ts'
import type { CodeGolfRecord } from '../state/progress.ts'
import { TactileButton } from './ui/TactileButton.tsx'

interface CompletionCardModalProps {
  readonly open: boolean
  readonly stages: readonly StageDefinition[]
  readonly completedStageIds: readonly string[]
  readonly codeGolfBest: CodeGolfRecord | null
  readonly userName: string
  readonly onChangeUserName: (name: string) => void
  readonly onClose: () => void
}

const CARD_WIDTH = 1080
const CARD_HEIGHT = 1350

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.closePath()
}

export function CompletionCardModal({
  open,
  stages,
  completedStageIds,
  codeGolfBest,
  userName,
  onChangeUserName,
  onClose,
}: CompletionCardModalProps) {
  const nameInputId = useId()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [rendering, setRendering] = useState(false)
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) {
      return
    }
    let cancelled = false

    const renderCard = async () => {
      setRendering(true)
      try {
        if (document.fonts?.ready) {
          await document.fonts.ready
        }
        const [ieeeLogo, culturalLogo] = await Promise.all([
          loadImageSafe('./logos/ieee-asmu.jpg'),
          loadImageSafe('./logos/asmu-cultural.jpg'),
        ])

        if (cancelled) {
          return
        }

        const canvas = canvasRef.current
        if (!canvas) {
          return
        }
        canvas.width = CARD_WIDTH
        canvas.height = CARD_HEIGHT
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          return
        }

        // Background gradient (oscilloscope deep slate)
        const bgGrad = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT)
        bgGrad.addColorStop(0, '#0B1220')
        bgGrad.addColorStop(0.55, '#0F172A')
        bgGrad.addColorStop(1, '#09101D')
        ctx.fillStyle = bgGrad
        ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

        // Subtle technical drafting grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)'
        ctx.lineWidth = 1
        for (let x = 0; x <= CARD_WIDTH; x += 45) {
          ctx.beginPath()
          ctx.moveTo(x, 0)
          ctx.lineTo(x, CARD_HEIGHT)
          ctx.stroke()
        }
        for (let y = 0; y <= CARD_HEIGHT; y += 45) {
          ctx.beginPath()
          ctx.moveTo(0, y)
          ctx.lineTo(CARD_WIDTH, y)
          ctx.stroke()
        }

        // Outer gold/emerald blueprint frame
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)'
        ctx.lineWidth = 3
        drawRoundedRect(ctx, 44, 44, CARD_WIDTH - 88, CARD_HEIGHT - 88, 32)
        ctx.stroke()

        ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)'
        ctx.lineWidth = 1.5
        drawRoundedRect(ctx, 60, 60, CARD_WIDTH - 120, CARD_HEIGHT - 120, 24)
        ctx.stroke()

        // Top logos inside crisp white rounded plates
        const loadedLogos = [ieeeLogo, culturalLogo].filter(
          (img): img is HTMLImageElement => img !== null,
        )
        if (loadedLogos.length > 0) {
          const plateW = loadedLogos.length === 2 ? 430 : 240
          const plateH = 104
          const plateX = (CARD_WIDTH - plateW) / 2
          const plateY = 92
          ctx.fillStyle = '#FFFFFF'
          drawRoundedRect(ctx, plateX, plateY, plateW, plateH, 18)
          ctx.fill()

          if (loadedLogos.length === 2) {
            const drawInside = (
              img: HTMLImageElement,
              boxX: number,
              boxY: number,
              boxW: number,
              boxH: number,
            ) => {
              const scale = Math.min(boxW / img.width, boxH / img.height)
              const dw = img.width * scale
              const dh = img.height * scale
              ctx.drawImage(
                img,
                boxX + (boxW - dw) / 2,
                boxY + (boxH - dh) / 2,
                dw,
                dh,
              )
            }
            drawInside(loadedLogos[0], plateX + 20, plateY + 14, 185, 76)
            ctx.fillStyle = 'rgba(148, 163, 184, 0.45)'
            ctx.fillRect(plateX + plateW / 2 - 1, plateY + 20, 2, plateH - 40)
            drawInside(loadedLogos[1], plateX + 225, plateY + 12, 185, 80)
          } else {
            const img = loadedLogos[0]
            const scale = Math.min(200 / img.width, 76 / img.height)
            const dw = img.width * scale
            const dh = img.height * scale
            ctx.drawImage(
              img,
              plateX + (plateW - dw) / 2,
              plateY + (plateH - dh) / 2,
              dw,
              dh,
            )
          }
        }

        // Mission Complete Tag
        ctx.textAlign = 'center'
        ctx.direction = 'ltr'
        ctx.fillStyle = 'rgba(16, 185, 129, 0.16)'
        drawRoundedRect(ctx, CARD_WIDTH / 2 - 180, 236, 360, 44, 22)
        ctx.fill()
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)'
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.fillStyle = '#6EE7B7'
        ctx.font = 'bold 20px ui-monospace, Consolas, monospace'
        ctx.fillText('MISSION ACCOMPLISHED', CARD_WIDTH / 2, 265)

        // Main Title (Persian + Hello World)
        ctx.direction = 'rtl'
        ctx.fillStyle = '#F8FAFC'
        ctx.font = 'bold 54px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText('از الکترون تا Hello World', CARD_WIDTH / 2, 350)

        // Personalized Learner Name
        const displayName = userName.trim() || 'مهندس آینده'
        ctx.direction = 'rtl'
        ctx.fillStyle = '#FCD34D'
        ctx.font = 'bold 34px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText(`گواهی تکمیل آزمایشگاه برای: ${displayName}`, CARD_WIDTH / 2, 418)

        // CRT Terminal Box showcasing Stage 8 HELLO WORLD
        ctx.fillStyle = '#050A14'
        drawRoundedRect(ctx, 130, 466, CARD_WIDTH - 260, 145, 20)
        ctx.fill()
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)'
        ctx.lineWidth = 2
        ctx.stroke()

        ctx.direction = 'ltr'
        ctx.fillStyle = '#94A3B8'
        ctx.font = 'bold 18px ui-monospace, Consolas, monospace'
        ctx.fillText('8-BIT CPU CONSOLE OUTPUT (STAGE 08)', CARD_WIDTH / 2, 508)
        ctx.fillStyle = '#34D399'
        ctx.font = 'bold 48px ui-monospace, Consolas, monospace'
        ctx.fillText('> HELLO WORLD_', CARD_WIDTH / 2, 574)

        // Stats Row (Stages Completed + Code Golf)
        const completedCount = stages.filter((s) =>
          completedStageIds.includes(s.id),
        ).length

        ctx.fillStyle = '#131C2E'
        drawRoundedRect(ctx, 130, 648, 390, 135, 18)
        ctx.fill()
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)'
        ctx.lineWidth = 1.5
        ctx.stroke()

        ctx.direction = 'rtl'
        ctx.fillStyle = '#CBD5E1'
        ctx.font = 'bold 22px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText('مراحل تکمیل‌شده', 325, 696)
        ctx.direction = 'ltr'
        ctx.fillStyle = '#38BDF8'
        ctx.font = 'bold 44px ui-monospace, Consolas, monospace'
        ctx.fillText(`${completedCount} / ${stages.length}`, 325, 754)

        ctx.fillStyle = '#131C2E'
        drawRoundedRect(ctx, 560, 648, 390, 135, 18)
        ctx.fill()
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)'
        ctx.lineWidth = 1.5
        ctx.stroke()

        ctx.direction = 'rtl'
        ctx.fillStyle = '#CBD5E1'
        ctx.font = 'bold 22px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText('رکورد گلفِ کد (IEEE)', 755, 696)
        ctx.direction = 'ltr'
        ctx.fillStyle = '#FBBF24'
        ctx.font = 'bold 28px ui-monospace, Consolas, monospace'
        ctx.fillText(
          codeGolfBest
            ? `${codeGolfBest.instructions} inst / ${codeGolfBest.cycles} cyc`
            : 'Ready to Golf',
          755,
          750,
        )

        // Earned Badges Grid (2 columns x 4 rows)
        ctx.direction = 'rtl'
        ctx.fillStyle = '#E2E8F0'
        ctx.font = 'bold 24px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText('نشان‌های مهندسی مسیر:', CARD_WIDTH / 2, 836)

        stages.forEach((stage, idx) => {
          const col = idx % 2
          const row = Math.floor(idx / 2)
          const boxW = 395
          const boxH = 68
          const x = col === 0 ? 555 : 130
          const y = 866 + row * 82
          const earned = completedStageIds.includes(stage.id)

          ctx.fillStyle = earned
            ? 'rgba(16, 185, 129, 0.14)'
            : 'rgba(30, 41, 59, 0.55)'
          drawRoundedRect(ctx, x, y, boxW, boxH, 14)
          ctx.fill()
          ctx.strokeStyle = earned
            ? 'rgba(16, 185, 129, 0.6)'
            : 'rgba(71, 85, 105, 0.5)'
          ctx.lineWidth = 1.5
          ctx.stroke()

          ctx.direction = 'rtl'
          ctx.fillStyle = earned ? '#A7F3D0' : '#94A3B8'
          ctx.font = 'bold 20px Vazirmatn, Tahoma, sans-serif'
          ctx.fillText(
            `${earned ? '✓' : '○'} ${stage.badgeTitleFa}`,
            x + boxW / 2,
            y + 42,
          )
        })

        // Footer Date & Handle
        const formattedDate = new Intl.DateTimeFormat('fa-IR', {
          dateStyle: 'long',
        }).format(new Date())

        ctx.direction = 'rtl'
        ctx.fillStyle = '#94A3B8'
        ctx.font = '20px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText(`تاریخ صدور: ${formattedDate}`, CARD_WIDTH / 2, 1236)

        ctx.direction = 'ltr'
        ctx.fillStyle = '#F59E0B'
        ctx.font = 'bold 22px ui-monospace, Consolas, monospace'
        ctx.fillText('@IEEE_ASMU  ·  انجمن علمی IEEE', CARD_WIDTH / 2, 1276)

        setPreviewDataUrl(canvas.toDataURL('image/png'))
      } finally {
        if (!cancelled) {
          setRendering(false)
        }
      }
    }

    void renderCard()
    return () => {
      cancelled = true
    }
  }, [open, stages, completedStageIds, codeGolfBest, userName])

  if (!open) {
    return null
  }

  const handleDownload = () => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        return
      }
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'electron-to-hello-world-badge.png'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }, 'image/png')
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="کارت اتمام مأموریت از الکترون تا Hello World"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/80 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-[#0F172A] p-5 text-slate-100 shadow-xl sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
          <h2 className="text-base font-extrabold text-white sm:text-lg">
            کارت اتمام مأموریت (PNG)
          </h2>
          <TactileButton
            aria-label="بستن پنجره"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-[#131C2E] px-3 py-1 text-xs font-bold text-slate-300 hover:text-white"
          >
            بستن ✕
          </TactileButton>
        </div>

        {/* Name Personalization */}
        <div className="mt-4">
          <label
            htmlFor={nameInputId}
            className="mb-1.5 block text-xs font-semibold text-slate-300"
          >
            نام یا لقب شما روی کارت (اختیاری — فقط در مرورگر خودتان ذخیره
            می‌شود):
          </label>
          <input
            id={nameInputId}
            type="text"
            maxLength={36}
            placeholder="مثلاً: سجاد، مهندس برق…"
            value={userName}
            onChange={(e) => onChangeUserName(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#0B1220] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-emerald-400"
          />
        </div>

        {/* Canvas (Hidden full-res) + Crisp Scaled Preview */}
        <canvas ref={canvasRef} className="hidden" />

        <div className="mt-4 flex justify-center rounded-xl border border-slate-800 bg-[#050A14] p-3">
          {previewDataUrl ? (
            <img
              src={previewDataUrl}
              alt="پیش‌نمایش کارت اتمام مأموریت از الکترون تا Hello World"
              width={432}
              height={540}
              className="h-auto max-h-[55vh] w-auto rounded-lg object-contain shadow-md"
            />
          ) : (
            <div className="py-16 text-xs text-slate-400">
              {rendering ? 'در حال ترسیم کارت…' : 'آماده‌سازی کارت…'}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] leading-5 text-slate-400">
            ساخته شده به‌صورت ۱۰۰٪ آفلاین روی دستگاه شما (ابعاد{' '}
            <span dir="ltr" className="font-mono">
              1080×1350
            </span>
            ؛ در آیفون در صورت نیاز تصویر را نگه دارید و Save Image بزنید).
          </p>

          <TactileButton
            disabled={!previewDataUrl}
            onClick={handleDownload}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-500 disabled:opacity-40"
          >
            دانلود کارت (PNG)
          </TactileButton>
        </div>
      </div>
    </div>
  )
}
