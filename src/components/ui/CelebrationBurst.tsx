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

const SPARKS: readonly SparkSpec[] = [
  { id: 1, left: '15%', top: '60%', tx: '-44px', ty: '-52px', color: '#F59E0B', delayMs: 0 },
  { id: 2, left: '24%', top: '35%', tx: '-26px', ty: '-68px', color: '#10B981', delayMs: 40 },
  { id: 3, left: '36%', top: '65%', tx: '-14px', ty: '-58px', color: '#22D3EE', delayMs: 80 },
  { id: 4, left: '50%', top: '50%', tx: '0px', ty: '-72px', color: '#F59E0B', delayMs: 20 },
  { id: 5, left: '62%', top: '62%', tx: '18px', ty: '-60px', color: '#10B981', delayMs: 60 },
  { id: 6, left: '74%', top: '42%', tx: '30px', ty: '-66px', color: '#22D3EE', delayMs: 30 },
  { id: 7, left: '84%', top: '58%', tx: '48px', ty: '-48px', color: '#F59E0B', delayMs: 70 },
  { id: 8, left: '42%', top: '38%', tx: '-34px', ty: '-40px', color: '#34D399', delayMs: 110 },
  { id: 9, left: '56%', top: '35%', tx: '36px', ty: '-42px', color: '#38BDF8', delayMs: 90 },
  { id: 10, left: '28%', top: '52%', tx: '-50px', ty: '-26px', color: '#FBBF24', delayMs: 50 },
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
      {SPARKS.map((spark) => {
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
            className="animate-spark-burst absolute h-2 w-2 rounded-full"
          />
        )
      })}
    </div>
  )
}
