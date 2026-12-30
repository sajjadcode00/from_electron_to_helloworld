import type { CSSProperties } from 'react'

interface SparkSpec {
  readonly id: number
  readonly left: string
  readonly top: string
  readonly tx: string
  readonly ty: string
  readonly color: string
  readonly delayMs: number
}

const BLUEPRINT_SPARKS: readonly SparkSpec[] = [
  { id: 1, left: '18%', top: '55%', tx: '-26px', ty: '-32px', color: '#00629B', delayMs: 0 },
  { id: 2, left: '32%', top: '42%', tx: '-14px', ty: '-38px', color: '#38BDF8', delayMs: 40 },
  { id: 3, left: '50%', top: '48%', tx: '0px', ty: '-42px', color: '#10B981', delayMs: 20 },
  { id: 4, left: '68%', top: '44%', tx: '16px', ty: '-36px', color: '#38BDF8', delayMs: 50 },
  { id: 5, left: '82%', top: '56%', tx: '28px', ty: '-30px', color: '#00629B', delayMs: 30 },
  { id: 6, left: '44%', top: '38%', tx: '-22px', ty: '-24px', color: '#10B981', delayMs: 70 },
]

interface CelebrationBurstProps {
  readonly active: boolean
}

export function CelebrationBurst({ active }: CelebrationBurstProps) {
  if (!active) {
    return null
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {BLUEPRINT_SPARKS.map((spark) => {
        const style = {
          left: spark.left,
          top: spark.top,
          backgroundColor: spark.color,
          animationDelay: `${spark.delayMs}ms`,
          '--tx': spark.tx,
          '--ty': spark.ty,
        } as CSSProperties

        return (
          <span
            key={spark.id}
            style={style}
            className="animate-spark-burst absolute h-1.5 w-1.5 rounded-full"
          />
        )
      })}
    </div>
  )
}
