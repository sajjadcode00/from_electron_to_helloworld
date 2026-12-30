import { useState } from 'react'

export interface BrandLogoSpec {
  readonly id: string
  readonly src: string
  readonly alt: string
  readonly width: number
  readonly height: number
  /** Apply white plate when the source raster has a solid/opaque background. */
  readonly needsWhitePlate: boolean
  readonly showInFooter: boolean
}

const HEADER_BRAND_LOGOS: readonly BrandLogoSpec[] = [
  {
    id: 'ieee-asmu',
    src: './logos/ieee-asmu.jpg',
    alt: 'لوگوی شاخهٔ دانشجویی IEEE دانشگاه شهید مدنی آذربایجان',
    width: 120,
    height: 44,
    needsWhitePlate: true,
    showInFooter: true,
  },
  {
    id: 'asmu-cultural',
    src: './logos/asmu-cultural.jpg',
    alt: 'لوگوی معاونت فرهنگی و اجتماعی دانشگاه شهید مدنی آذربایجان',
    width: 56,
    height: 44,
    needsWhitePlate: true,
    showInFooter: false,
  },
]

interface BrandLogosProps {
  readonly variant?: 'header' | 'footer'
  readonly compact?: boolean
}

export function BrandLogos({
  variant = 'header',
  compact = false,
}: BrandLogosProps) {
  const [failedIds, setFailedIds] = useState<readonly string[]>([])

  const visibleLogos = HEADER_BRAND_LOGOS.filter(
    (logo) =>
      (variant === 'header' || logo.showInFooter) &&
      !failedIds.includes(logo.id),
  )

  if (visibleLogos.length === 0) {
    return null
  }

  return (
    <div className="flex flex-nowrap items-center gap-2 sm:gap-3">
      {visibleLogos.map((logo, idx) => (
        <div key={logo.id} className="flex items-center gap-2 sm:gap-3">
          {variant === 'header' && idx > 0 ? (
            <span
              aria-hidden="true"
              className="h-7 w-px shrink-0 bg-slate-300/70 sm:h-9"
            />
          ) : null}

          <div
            className={
              logo.needsWhitePlate
                ? 'inline-flex shrink-0 items-center justify-center rounded-lg border border-[#E2DEC9] bg-white px-2 py-1 shadow-2xs'
                : 'inline-flex shrink-0 items-center justify-center rounded-lg px-1 py-0.5'
            }
          >
            <img
              src={logo.src}
              alt={logo.alt}
              width={compact ? Math.round(logo.width * 0.8) : logo.width}
              height={compact ? Math.round(logo.height * 0.8) : logo.height}
              className={
                compact
                  ? 'h-7 w-auto max-w-[110px] object-contain sm:h-8'
                  : 'h-8 w-auto max-w-[120px] object-contain sm:h-11 sm:max-w-[140px]'
              }
              onError={() => {
                setFailedIds((prev) =>
                  prev.includes(logo.id) ? prev : [...prev, logo.id],
                )
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
