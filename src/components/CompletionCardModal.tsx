import QRCode from 'qrcode'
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

function resolveAppShareUrl(): string {
  const configured = import.meta.env?.VITE_APP_URL
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/[?#].*$/, '')
  }
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${window.location.pathname}`.replace(
      /[?#].*$/,
      '',
    )
  }
  return 'https://ieee-asmu.ir/electron-to-hello-world'
}

function shortenUrlForLabel(fullUrl: string): string {
  const stripped = fullUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, '')
  return stripped.length > 34 ? `${stripped.slice(0, 31)}…` : stripped
}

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

        const shareUrl = resolveAppShareUrl()
        const qrCanvas = document.createElement('canvas')

        const [ieeeLogo, culturalLogo] = await Promise.all([
          loadImageSafe('./logos/ieee-asmu.jpg'),
          loadImageSafe('./logos/asmu-cultural.jpg'),
          QRCode.toCanvas(qrCanvas, shareUrl, {
            width: 112,
            margin: 1,
            color: { dark: '#0B1220', light: '#FFFFFF' },
          }).catch(() => null),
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

        // Architectural IEEE Slate Background (#0B1220)
        ctx.fillStyle = '#0B1220'
        ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

        // Subtle crisp blueprint grid (low opacity)
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)'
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

        // IEEE Blue top bar & razor-thin architectural hairline frames
        ctx.fillStyle = '#00629B'
        ctx.fillRect(48, 48, CARD_WIDTH - 96, 8)

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)'
        ctx.lineWidth = 1.5
        drawRoundedRect(ctx, 48, 48, CARD_WIDTH - 96, CARD_HEIGHT - 96, 20)
        ctx.stroke()

        // Dual Logos in balanced crisp white plate
        const loadedLogos = [ieeeLogo, culturalLogo].filter(
          (img): img is HTMLImageElement => img !== null,
        )
        if (loadedLogos.length > 0) {
          const plateW = loadedLogos.length === 2 ? 430 : 240
          const plateH = 96
          const plateX = (CARD_WIDTH - plateW) / 2
          const plateY = 86
          ctx.fillStyle = '#FFFFFF'
          drawRoundedRect(ctx, plateX, plateY, plateW, plateH, 14)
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
            drawInside(loadedLogos[0], plateX + 20, plateY + 12, 185, 72)
            ctx.fillStyle = '#E2E8F0'
            ctx.fillRect(plateX + plateW / 2 - 1, plateY + 18, 1.5, plateH - 36)
            drawInside(loadedLogos[1], plateX + 225, plateY + 12, 185, 72)
          } else {
            const img = loadedLogos[0]
            const scale = Math.min(200 / img.width, 72 / img.height)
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

        // Clean IEEE Certification Pill
        ctx.textAlign = 'center'
        ctx.direction = 'ltr'
        ctx.fillStyle = 'rgba(0, 98, 155, 0.28)'
        drawRoundedRect(ctx, CARD_WIDTH / 2 - 190, 212, 380, 40, 20)
        ctx.fill()
        ctx.strokeStyle = '#38BDF8'
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.fillStyle = '#E0F2FE'
        ctx.font = 'bold 18px ui-monospace, Consolas, monospace'
        ctx.fillText('IEEE ASMU · MISSION VERIFIED', CARD_WIDTH / 2, 238)

        // Main Persian Title
        ctx.direction = 'rtl'
        ctx.fillStyle = '#F8FAFC'
        ctx.font = 'bold 50px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText('از الکترون تا Hello World', CARD_WIDTH / 2, 318)

        // Learner Name
        const displayName = userName.trim() || 'مهندس آینده'
        ctx.direction = 'rtl'
        ctx.fillStyle = '#38BDF8'
        ctx.font = 'bold 31px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText(`گواهی تکمیل آزمایشگاه: ${displayName}`, CARD_WIDTH / 2, 382)

        // Stage 8 Terminal Box
        ctx.fillStyle = '#070D18'
        drawRoundedRect(ctx, 130, 428, CARD_WIDTH - 260, 140, 16)
        ctx.fill()
        ctx.strokeStyle = '#1E293B'
        ctx.lineWidth = 1.5
        ctx.stroke()

        ctx.direction = 'ltr'
        ctx.fillStyle = '#64748B'
        ctx.font = 'bold 17px ui-monospace, Consolas, monospace'
        ctx.fillText('8-BIT CPU CONSOLE OUTPUT (STAGE 08)', CARD_WIDTH / 2, 468)
        ctx.fillStyle = '#10B981'
        ctx.font = 'bold 46px ui-monospace, Consolas, monospace'
        ctx.fillText('> HELLO WORLD_', CARD_WIDTH / 2, 532)

        // Stats Row
        const completedCount = stages.filter((s) =>
          completedStageIds.includes(s.id),
        ).length

        ctx.fillStyle = '#0F172A'
        drawRoundedRect(ctx, 130, 600, 395, 126, 14)
        ctx.fill()
        ctx.strokeStyle = '#1E293B'
        ctx.lineWidth = 1.5
        ctx.stroke()

        ctx.direction = 'rtl'
        ctx.fillStyle = '#94A3B8'
        ctx.font = 'bold 21px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText('مراحل تکمیل‌شده', 327, 646)
        ctx.direction = 'ltr'
        ctx.fillStyle = '#38BDF8'
        ctx.font = 'bold 40px ui-monospace, Consolas, monospace'
        ctx.fillText(`${completedCount} / ${stages.length}`, 327, 700)

        ctx.fillStyle = '#0F172A'
        drawRoundedRect(ctx, 555, 600, 395, 126, 14)
        ctx.fill()
        ctx.strokeStyle = '#1E293B'
        ctx.lineWidth = 1.5
        ctx.stroke()

        ctx.direction = 'rtl'
        ctx.fillStyle = '#94A3B8'
        ctx.font = 'bold 21px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText('رکورد گلفِ کد (IEEE)', 752, 646)
        ctx.direction = 'ltr'
        ctx.fillStyle = '#F59E0B'
        ctx.font = 'bold 25px ui-monospace, Consolas, monospace'
        ctx.fillText(
          codeGolfBest
            ? `${codeGolfBest.instructions} inst / ${codeGolfBest.cycles} cyc`
            : 'Standard Mode',
          752,
          698,
        )

        // Badges Grid
        ctx.direction = 'rtl'
        ctx.fillStyle = '#CBD5E1'
        ctx.font = 'bold 22px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText('نشان‌های مهندسی مسیر:', CARD_WIDTH / 2, 774)

        stages.forEach((stage, idx) => {
          const col = idx % 2
          const row = Math.floor(idx / 2)
          const boxW = 395
          const boxH = 62
          const x = col === 0 ? 555 : 130
          const y = 802 + row * 74
          const earned = completedStageIds.includes(stage.id)

          ctx.fillStyle = earned ? '#0F2522' : '#0F172A'
          drawRoundedRect(ctx, x, y, boxW, boxH, 12)
          ctx.fill()
          ctx.strokeStyle = earned ? '#10B981' : '#1E293B'
          ctx.lineWidth = 1.25
          ctx.stroke()

          ctx.direction = 'rtl'
          ctx.fillStyle = earned ? '#A7F3D0' : '#64748B'
          ctx.font = 'bold 19px Vazirmatn, Tahoma, sans-serif'
          ctx.fillText(
            `${earned ? '✓' : '○'} ${stage.badgeTitleFa}`,
            x + boxW / 2,
            y + 38,
          )
        })

        // Divider above Footer + QR Code
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(130, 1126)
        ctx.lineTo(950, 1126)
        ctx.stroke()

        // QR Code quiet-zone white plate in bottom-left corner
        const qrPlateSize = 128
        const qrPlateX = 130
        const qrPlateY = 1148
        ctx.fillStyle = '#FFFFFF'
        drawRoundedRect(ctx, qrPlateX, qrPlateY, qrPlateSize, qrPlateSize, 12)
        ctx.fill()
        if (qrCanvas.width > 0) {
          ctx.drawImage(
            qrCanvas,
            qrPlateX + 8,
            qrPlateY + 8,
            qrPlateSize - 16,
            qrPlateSize - 16,
          )
        }

        // Right-aligned metadata + QR CTA beside the QR plate
        const formattedDate = new Intl.DateTimeFormat('fa-IR', {
          dateStyle: 'long',
        }).format(new Date())

        ctx.textAlign = 'right'
        ctx.direction = 'rtl'
        ctx.fillStyle = '#F8FAFC'
        ctx.font = 'bold 24px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText('اسکن کن و امتحان کن!', 950, 1178)

        ctx.fillStyle = '#94A3B8'
        ctx.font = '19px Vazirmatn, Tahoma, sans-serif'
        ctx.fillText(`تاریخ صدور: ${formattedDate}`, 950, 1214)

        ctx.textAlign = 'left'
        ctx.direction = 'ltr'
        ctx.fillStyle = '#38BDF8'
        ctx.font = 'bold 17px ui-monospace, Consolas, monospace'
        ctx.fillText(shortenUrlForLabel(shareUrl), 282, 1246)

        ctx.textAlign = 'right'
        ctx.direction = 'ltr'
        ctx.fillStyle = '#94A3B8'
        ctx.font = 'bold 18px ui-monospace, Consolas, monospace'
        ctx.fillText('@IEEE_ASMU  ·  انجمن علمی IEEE', 950, 1264)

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
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#0B1220] shadow-sm">
        <div aria-hidden="true" className="h-1 w-full bg-[#00629B]" />
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
            <h2 className="text-base font-extrabold text-[#0B1220] sm:text-lg">
              کارت اتمام مأموریت (PNG)
            </h2>
            <TactileButton
              aria-label="بستن پنجره"
              onClick={onClose}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              بستن ✕
            </TactileButton>
          </div>

          <div className="mt-4">
            <label
              htmlFor={nameInputId}
              className="mb-1.5 block text-xs font-semibold text-[#0B1220]"
            >
              نام یا لقب شما روی کارت (اختیاری — ذخیرهٔ محلی):
            </label>
            <input
              id={nameInputId}
              type="text"
              maxLength={36}
              placeholder="مثلاً: سجاد، مهندس برق…"
              value={userName}
              onChange={(e) => onChangeUserName(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1220] placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#00629B]"
            />
          </div>

          <canvas ref={canvasRef} className="hidden" />

          <div className="mt-4 flex justify-center rounded-xl border border-slate-200 bg-[#0B1220] p-3">
            {previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="پیش‌نمایش کارت اتمام مأموریت از الکترون تا Hello World"
                width={432}
                height={540}
                className="h-auto max-h-[55vh] w-auto rounded-lg object-contain"
              />
            ) : (
              <div className="py-16 text-xs text-slate-400">
                {rendering ? 'در حال ترسیم کارت…' : 'آماده‌سازی کارت…'}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs leading-5 text-slate-500">
              خروجی آفلاین{' '}
              <span dir="ltr" className="font-mono">
                1080×1350
              </span>{' '}
              همراه با QR Code اختصاصی (در آیفون در صورت نیاز تصویر را نگه
              دارید و Save Image بزنید).
            </p>

            <TactileButton
              disabled={!previewDataUrl}
              onClick={handleDownload}
              className="min-h-11 rounded-lg bg-[#00629B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#004E7C] disabled:opacity-40"
            >
              دانلود کارت (PNG)
            </TactileButton>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CompletionCardModal
