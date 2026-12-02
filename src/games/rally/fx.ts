/**
 * ラリーの手応えの演出（見た目だけ。判定や点には関わらない）。
 *   残像 …… 飛んでいる球のうしろに うすい尾。強く打った球はオレンジ
 *   はじけ …… 打った所・的に入った所で、光の粒が はじける
 *   ゆれ …… 強く打ったときだけ、画面を少しゆらす
 *   文字 …… 「2れんぞく！」などを、その場から浮かせて消す
 *   速さ …… 自分が打った球の速さ（km/h）を打点から浮かせる。振る速さが球の速さになったと分かるように
 *   ため …… 強く打った瞬間だけ、球をほんの一瞬止める（ヒットストップ）
 * 「動きを減らす」設定（prefers-reduced-motion）のときは、ゆれ・粒・ためを出さない。
 */
import type { Vec } from './physics'

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  color: string
}

interface Ring {
  x: number
  y: number
  age: number
  life: number
  color: string
  size: number
}

interface Pop {
  x: number
  y: number
  text: string
  age: number
  life: number
  color: string
  /** 文字の大きさの倍率 */
  size: number
}

interface TrailPoint {
  x: number
  y: number
  age: number
}

interface Ripple {
  x: number
  y: number
  age: number
  life: number
}

/** 強い打球とみなす振りの強さ（physics の powerFromSwing。1＝深く速い球） */
export const STRONG_POWER = 0.95
const TRAIL_LIFE = 0.19
const SHAKE_TIME = 0.18
const RIPPLE_LIFE = 0.34
/** 強く打ったときに球を止める時間（秒）。長いと遅れて感じるので短く */
export const HIT_STOP = 0.06

export const FX_COLOR = { hit: '#fff1a8', strong: '#ff8a3d', good: '#d8f04c', sensei: '#3fd08f' }

function reducedMotion(): boolean {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export class RallyFx {
  private sparks: Spark[] = []
  private rings: Ring[] = []
  private pops: Pop[] = []
  private trail: TrailPoint[] = []
  private ripples: Ripple[] = []
  private shakeT = 0
  private shakeAmp = 0
  private stopT = 0
  /** 球の尾をオレンジにする（強い打球のあいだ） */
  private hot = false
  private readonly calm: boolean
  private readonly rand: () => number

  constructor(rand: () => number = Math.random, calm = reducedMotion()) {
    this.rand = rand
    this.calm = calm
  }

  /** 打った：打点で はじける。強い打球は大きく・オレンジ・少しゆれる */
  hit(at: Vec, power: number, mine: boolean): void {
    const strong = power >= STRONG_POWER
    this.hot = strong
    this.trail = []
    const color = strong ? FX_COLOR.strong : mine ? FX_COLOR.hit : FX_COLOR.sensei
    this.rings.push({ x: at.x, y: at.y, age: 0, life: strong ? 0.35 : 0.25, color, size: strong ? 1.6 : 1.0 })
    this.burst(at, strong ? 14 : 6, color, strong ? 7 : 4)
    if (strong && mine) {
      this.shake(5)
      if (!this.calm) this.stopT = HIT_STOP
    }
  }

  /** 自分が打った球の速さを、打点から浮かせる。強い球はオレンジで大きく */
  speed(at: Vec, kmh: number, strong: boolean): void {
    this.pops.push({ x: at.x, y: at.y, text: `${kmh}km/h`, age: 0, life: 0.9, color: strong ? FX_COLOR.strong : FX_COLOR.hit, size: strong ? 0.8 : 0.6 })
  }

  /** ヒットストップ中か。止めている間は true（進行を止める側が毎フレーム呼ぶ） */
  holding(dt: number): boolean {
    if (this.stopT <= 0) return false
    this.stopT -= dt
    return true
  }

  /** 的に入った・ラリーの節目：大きめの はじけ */
  celebrate(at: Vec, text?: string): void {
    this.rings.push({ x: at.x, y: at.y, age: 0, life: 0.5, color: FX_COLOR.good, size: 2.4 })
    this.burst(at, 18, FX_COLOR.good, 6)
    if (text) this.pops.push({ x: at.x, y: at.y, text, age: 0, life: 1.1, color: FX_COLOR.good, size: 1 })
  }

  /** コートのバウンド：白い波紋を広げる */
  bounce(at: Vec): void {
    this.ripples.push({ x: at.x, y: at.y, age: 0, life: RIPPLE_LIFE })
  }

  /** 新しいポイント・新しい球：残像を消す */
  reset(): void {
    this.trail = []
    this.ripples = []
    this.hot = false
    this.stopT = 0
  }

  private burst(at: Vec, n: number, color: string, speed: number): void {
    if (this.calm) return
    for (let i = 0; i < n; i++) {
      const a = this.rand() * Math.PI * 2
      const v = speed * (0.4 + this.rand() * 0.6)
      this.sparks.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.35 + this.rand() * 0.25, color })
    }
  }

  private shake(px: number): void {
    if (this.calm) return
    this.shakeT = SHAKE_TIME
    this.shakeAmp = px
  }

  /** 毎フレーム。ball は見えている球（見えないときは null） */
  update(dt: number, ball: Vec | null): void {
    for (const p of this.sparks) {
      p.age += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vx *= 1 - Math.min(1, dt * 4)
      p.vy *= 1 - Math.min(1, dt * 4)
    }
    this.sparks = this.sparks.filter((p) => p.age < p.life)
    for (const r of this.rings) r.age += dt
    this.rings = this.rings.filter((r) => r.age < r.life)
    for (const p of this.pops) p.age += dt
    this.pops = this.pops.filter((p) => p.age < p.life)
    for (const t of this.trail) t.age += dt
    this.trail = this.trail.filter((t) => t.age < TRAIL_LIFE)
    if (ball) this.trail.push({ x: ball.x, y: ball.y, age: 0 })
    for (const rp of this.ripples) rp.age += dt
    this.ripples = this.ripples.filter((rp) => rp.age < rp.life)
    this.shakeT = Math.max(0, this.shakeT - dt)
  }

  /** 画面のゆれ（px）。描く前に ctx をずらす */
  offset(): Vec {
    if (this.shakeT <= 0) return { x: 0, y: 0 }
    const k = (this.shakeT / SHAKE_TIME) * this.shakeAmp
    return { x: (this.rand() * 2 - 1) * k, y: (this.rand() * 2 - 1) * k }
  }

  /** 球の下に描く（バウンド波紋・発光残像） */
  drawUnder(ctx: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, s: number): void {
    // コートのバウンド波紋
    for (const rp of this.ripples) {
      const k = rp.age / rp.life
      const rx = (0.16 + k * 0.52) * s
      const ry = (0.12 + k * 0.38) * s
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(X(rp.x), Y(rp.y), rx, ry, 0, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - k) * 0.72})`
      ctx.lineWidth = Math.max(1.5, 0.06 * s * (1 - k * 0.5))
      ctx.stroke()
      ctx.restore()
    }

    const n = this.trail.length
    if (n < 2) return
    ctx.lineCap = 'round'
    for (let i = 1; i < n; i++) {
      const a = this.trail[i - 1]
      const b = this.trail[i]
      const k = 1 - b.age / TRAIL_LIFE
      // 外側のやわらかいオーラ
      ctx.beginPath()
      ctx.moveTo(X(a.x), Y(a.y))
      ctx.lineTo(X(b.x), Y(b.y))
      ctx.strokeStyle = this.hot ? `rgba(255, 138, 61, ${0.32 * k})` : `rgba(216, 240, 74, ${0.22 * k})`
      ctx.lineWidth = Math.max(3, (this.hot ? 0.44 : 0.3) * s * k)
      ctx.stroke()
      // 内側の明るい芯
      ctx.beginPath()
      ctx.moveTo(X(a.x), Y(a.y))
      ctx.lineTo(X(b.x), Y(b.y))
      ctx.strokeStyle = this.hot ? `rgba(255, 232, 168, ${0.78 * k})` : `rgba(255, 248, 210, ${0.58 * k})`
      ctx.lineWidth = Math.max(1.5, (this.hot ? 0.17 : 0.11) * s * k)
      ctx.stroke()
    }
    ctx.lineCap = 'butt'
  }

  /** 球の上に描く（はじけ・二重衝撃波・集中線フラッシュ・文字） */
  drawOver(ctx: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, s: number): void {
    for (const r of this.rings) {
      const k = r.age / r.life
      const easeOut = 1 - (1 - k) * (1 - k)
      ctx.beginPath()
      ctx.arc(X(r.x), Y(r.y), (0.28 + easeOut * r.size) * s, 0, Math.PI * 2)
      ctx.strokeStyle = r.color
      ctx.globalAlpha = 1 - k
      ctx.lineWidth = Math.max(2, 0.13 * s * (1 - k))
      ctx.stroke()
      // 強打・お祝いのときは内側に白い二次衝撃波＋瞬間の放射フラッシュ
      if (r.size >= 1.5) {
        ctx.beginPath()
        ctx.arc(X(r.x), Y(r.y), (0.14 + easeOut * r.size * 0.62) * s, 0, Math.PI * 2)
        ctx.strokeStyle = '#ffffff'
        ctx.globalAlpha = (1 - k) * 0.7
        ctx.lineWidth = Math.max(1.5, 0.06 * s * (1 - k))
        ctx.stroke()
        if (!this.calm && r.age < 0.14) {
          const fk = 1 - r.age / 0.14
          ctx.strokeStyle = '#fff6c7'
          ctx.globalAlpha = fk * 0.85
          ctx.lineWidth = Math.max(1.5, 0.045 * s)
          for (let j = 0; j < 8; j++) {
            const ang = (j * Math.PI) / 4 + 0.2
            const r0 = (0.32 + (1 - fk) * 0.45) * s
            const r1 = (0.68 + (1 - fk) * 0.72) * s
            ctx.beginPath()
            ctx.moveTo(X(r.x) + Math.cos(ang) * r0, Y(r.y) + Math.sin(ang) * r0)
            ctx.lineTo(X(r.x) + Math.cos(ang) * r1, Y(r.y) + Math.sin(ang) * r1)
            ctx.stroke()
          }
        }
      }
    }
    ctx.lineCap = 'round'
    for (const p of this.sparks) {
      const k = p.age / p.life
      ctx.globalAlpha = 1 - k
      ctx.strokeStyle = p.color
      ctx.lineWidth = Math.max(2, 0.095 * s * (1 - k * 0.55))
      // 進行方向に少し伸ばしてキレのある火花に
      ctx.beginPath()
      ctx.moveTo(X(p.x), Y(p.y))
      ctx.lineTo(X(p.x - p.vx * 0.032), Y(p.y - p.vy * 0.032))
      ctx.stroke()
    }
    ctx.lineCap = 'butt'
    ctx.globalAlpha = 1
    for (const p of this.pops) {
      const k = p.age / p.life
      // はじめに弾むように大きくなり、上へ浮きながら消える
      const grow = Math.min(1, p.age / 0.13)
      const popScale = grow < 1 ? 0.55 + 0.55 * grow : 1.1 - Math.min(0.1, (p.age - 0.13) * 0.8)
      ctx.globalAlpha = k < 0.72 ? 1 : 1 - (k - 0.72) / 0.28
      ctx.font = `900 ${Math.round(Math.max(18, 0.9 * s) * p.size * popScale)}px "Zen Maru Gothic", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const y = Y(p.y) - k * 1.75 * s
      ctx.lineWidth = Math.max(3.5, 0.18 * s)
      ctx.strokeStyle = '#12302b'
      ctx.strokeText(p.text, X(p.x), y)
      ctx.fillStyle = p.color
      ctx.fillText(p.text, X(p.x), y)
    }
    ctx.globalAlpha = 1
  }

  /** テスト用：いま出ている粒・輪・文字の数 */
  counts(): { sparks: number; rings: number; pops: number; trail: number } {
    return { sparks: this.sparks.length, rings: this.rings.length, pops: this.pops.length, trail: this.trail.length }
  }
}
