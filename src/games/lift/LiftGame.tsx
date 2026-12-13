/**
 * ポンポン リフティング（ひとり）の画面。手に持って遊ぶので画面は回さない。
 * どこを触っても、指の少し上にラケットが来る。ボールの影の所にラケットを動かして受ける。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { useFrame } from '../../core/loop'
import { LEVEL_INFO } from '../../core/players'
import type { Level } from '../../core/players'
import { mulberry32 } from '../../core/rng'
import { sfx, unlockAudio } from '../../core/sound'
import { speak } from '../../core/speak'
import { useStage } from '../../core/Stage'
import { load, save } from '../../core/storage'
import { PHRASES } from '../../core/voiceLines'
import { usePlay } from '../../shell/playContext'
import { Notice, Result } from '../../ui/GameUI'
import type { NoticeData } from '../../ui/GameUI'
import { drawPaddleArt } from '../../ui/paddleArt'
import type { PaddleLook } from '../../ui/paddleArt'
import type { Face } from '../../ui/Hawk'
import { HawkCut } from '../../ui/hawkArt'
import { drawSoftBall } from '../../ui/softBall'
import { BALL_R, createLift, FIELD_H, FIELD_W, GRAVITY, movePaddle, stepLift } from './lift'
import type { LiftState } from './lift'
import './lift.css'

interface Props {
  levels: [Level, Level]
  paused: boolean
  onRestart: () => void
}

const bestKey = (lv: Level) => `lift-best-${lv}`
const HUD = 64
/** 指より少し上にラケットを出す（指で隠れないように） */
const FINGER_OFFSET = 14

interface LiftBurst {
  x: number
  y: number
  age: number
  life: number
  big: boolean
}

interface LiftSpark {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  color: string
}

interface LiftPop {
  x: number
  y: number
  text: string
  age: number
  life: number
  big: boolean
}

interface LiftFxState {
  bursts: LiftBurst[]
  sparks: LiftSpark[]
  pops: LiftPop[]
  /** 打った瞬間のラケットの反動（0〜1で減衰） */
  recoil: number
  /** 10回節目の短いヒットストップ（秒） */
  stopT: number
}

const reduceMotion = () => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export function LiftGame({ levels, paused, onRestart }: Props) {
  const stage = useStage()
  const play = usePlay()
  const contest = play.contest
  const level = levels[0]
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const game = useMemo<LiftState>(() => createLift(level), [level])
  const rand = useMemo(() => (contest ? mulberry32(contest.seed) : Math.random), [contest])
  const fx = useRef<LiftFxState>({ bursts: [], sparks: [], pops: [], recoil: 0, stopT: 0 })
  const calm = useMemo(() => reduceMotion(), [])
  const noticeTimer = useRef(0)
  const [count, setCount] = useState(0)
  const [face, setFace] = useState<Face>('think')
  const [notice, setNotice] = useState<NoticeData | null>({ title: 'かげの ところで うけてね', face: 'think', only: 0 })
  const [over, setOver] = useState<{ count: number; best: number } | null>(null)

  const view = useMemo(() => {
    const scale = Math.min((stage.w - 16) / FIELD_W, (stage.h - HUD - 12) / FIELD_H)
    return { scale, ox: (stage.w - FIELD_W * scale) / 2, oy: HUD + (stage.h - HUD - 12 - FIELD_H * scale) / 2 }
  }, [stage.w, stage.h])

  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __lift?: LiftState }).__lift = game
  }, [game])

  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    c.width = Math.round(stage.w * dpr)
    c.height = Math.round(stage.h * dpr)
    c.style.width = `${stage.w}px`
    c.style.height = `${stage.h}px`
    c.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
  }, [stage.w, stage.h])

  useFrame((dt) => {
    if (!paused && !over) {
      if (noticeTimer.current > 0) {
        noticeTimer.current -= dt
        if (noticeTimer.current <= 0) setNotice(null)
      }
      // 10回節目のごく短いヒットストップ（見た目だけ。乱数シードや判定に影響しない）
      const holding = fx.current.stopT > 0
      if (holding) fx.current.stopT = Math.max(0, fx.current.stopT - dt)
      if (!holding) for (const ev of stepLift(game, dt, rand)) {
        if (ev.type === 'pon') {
          sfx.pop(0.4 + Math.min(0.5, ev.count / 60))
          setCount(ev.count)
          const big = ev.count % 10 === 0
          fx.current.recoil = big ? 1 : 0.65
          if (big && !calm) fx.current.stopT = 0.045
          fx.current.bursts.push({ x: game.ball.x, y: game.ball.y, age: 0, life: big ? 0.55 : 0.32, big })
          fx.current.pops.push({
            x: game.ball.x,
            y: game.ball.y,
            text: big ? `${ev.count}かい！` : '+1',
            age: 0,
            life: big ? 0.85 : 0.48,
            big,
          })
          if (!calm) {
            const n = big ? 14 : 6
            for (let i = 0; i < n; i++) {
              // 見た目専用の火花なので、じゅんばんモード共有シード（rand）を消費しない
              const a = Math.random() * Math.PI * 2
              const sp = (big ? 28 : 16) * (0.4 + Math.random() * 0.7)
              fx.current.sparks.push({
                x: game.ball.x,
                y: game.ball.y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                age: 0,
                life: 0.28 + Math.random() * 0.2,
                color: big ? '#d8f04a' : '#fff1a8',
              })
            }
          }
          if (ev.count === 1) setNotice(null)
          if (big) {
            sfx.combo(Math.floor(ev.count / 10))
            setFace('ok')
            setNotice({ title: `${ev.count}かい！`, sub: 'すごい！', face: 'ok', only: 0 })
            noticeTimer.current = 1.2
          } else if (ev.count % 10 === 2) setFace('think')
        } else if (ev.type === 'drop') {
          sfx.ng()
          setFace('oops')
        } else if (ev.type === 'over') {
          sfx.fanfare()
          setNotice(null)
          play.finish({ value: ev.count })
          if (contest) {
            setOver({ count: ev.count, best: 0 })
            continue
          }
          const prev = load<number>(bestKey(level), 0)
          const best = Math.max(prev, ev.count)
          save(bestKey(level), best)
          if (ev.count > prev) speak(PHRASES.great)
          setOver({ count: ev.count, best })
        }
      }
      fx.current.recoil = Math.max(0, fx.current.recoil - dt * 8)
      for (const b of fx.current.bursts) b.age += dt
      fx.current.bursts = fx.current.bursts.filter((b) => b.age < b.life)
      for (const sp of fx.current.sparks) {
        sp.age += dt
        sp.x += sp.vx * dt
        sp.y += sp.vy * dt
      }
      fx.current.sparks = fx.current.sparks.filter((sp) => sp.age < sp.life)
      for (const p of fx.current.pops) p.age += dt
      fx.current.pops = fx.current.pops.filter((p) => p.age < p.life)
    }
    const ctx = canvasRef.current?.getContext('2d')
    if (ctx) draw(ctx, stage.w, stage.h, view, game, play.paddles[0], fx.current)
  })

  const onPointer = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.type === 'pointerdown') {
      unlockAudio()
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // 捕まえられなくても動く
      }
    }
    if (paused || over) return
    const p = stage.toLogical(e.clientX, e.clientY)
    movePaddle(game, (p.x - view.ox) / view.scale, (p.y - view.oy) / view.scale - FINGER_OFFSET)
  }

  return (
    <div className="lift">
      <canvas
        ref={canvasRef}
        className="lift-canvas"
        data-testid="lift-canvas"
        onPointerDown={onPointer}
        onPointerMove={onPointer}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className="lift-hud">
        <HawkCut art={face} height={52} />
        <span className="lift-count" aria-label={`${count}かい`}>
          <span key={count} className="lift-count-num">
            {count}
          </span>
          <small>かい</small>
        </span>
      </div>
      <Notice data={notice} />
      {over && !contest && (
        <Result
          single
          title={() => `${over.count}かい つづいた！`}
          sub={() => (over.count >= over.best && over.count > 0 ? 'さいこう きろく！' : `さいこうは ${over.best}かい（${LEVEL_INFO[level].label}）`)}
          face={() => (over.count >= over.best && over.count > 0 ? 'ok' : 'eh')}
          onAgain={onRestart}
        />
      )}
    </div>
  )
}

interface View {
  scale: number
  ox: number
  oy: number
}

function draw(ctx: CanvasRenderingContext2D, w: number, h: number, v: View, s: LiftState, look: PaddleLook, fx: LiftFxState) {
  const k = v.scale
  const X = (x: number) => v.ox + x * k
  const Y = (y: number) => v.oy + y * k
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h)
  bgGrad.addColorStop(0, '#fff7e6')
  bgGrad.addColorStop(1, '#f4e3c2')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, w, h)
  // 場（コートの立体グラデーションと線）
  ctx.beginPath()
  ctx.roundRect(X(0), Y(0), FIELD_W * k, FIELD_H * k, 14)
  const courtGrad = ctx.createLinearGradient(X(0), Y(0), X(0), Y(FIELD_H))
  courtGrad.addColorStop(0, '#297a54')
  courtGrad.addColorStop(0.5, '#349668')
  courtGrad.addColorStop(1, '#297a54')
  ctx.fillStyle = courtGrad
  ctx.fill()
  // サービスラインとセンターサービスライン（コートの一部に見えるように）
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(X(0), Y(FIELD_H * 0.22))
  ctx.lineTo(X(FIELD_W), Y(FIELD_H * 0.22))
  ctx.moveTo(X(FIELD_W / 2), Y(FIELD_H * 0.22))
  ctx.lineTo(X(FIELD_W / 2), Y(FIELD_H))
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(X(0), Y(0), FIELD_W * k, FIELD_H * k, 14)
  ctx.lineWidth = 3
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()

  const b = s.ball
  // 落ちる場所の目じるし（ちびっこ・キッズ）
  if ((s.level === 'chibi' || s.level === 'kids') && s.phase === 'play' && b.vz < 0 && b.z > 0) {
    // いまの高さから地面に着くまでの時間
    const tLand = (b.vz + Math.sqrt(b.vz * b.vz + 2 * GRAVITY * b.z)) / GRAVITY
    const lx = b.x + b.vx * tLand
    const ly = b.y + b.vy * tLand
    ctx.setLineDash([5, 5])
    ctx.beginPath()
    ctx.arc(X(lx), Y(ly), BALL_R * 1.8 * k, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(212, 240, 60, 0.9)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.setLineDash([])
  }

  // ラケット（原画の形。上から見た面。握りは手前。打った瞬間はわずかに弾む反動）
  const p = s.paddle
  const recoilPx = fx.recoil * 3.5 * k
  drawPaddleArt(ctx, { x: X(p.x), y: Y(p.y) + recoilPx, faceLen: p.len * k * (1 + fx.recoil * 0.06), angle: -Math.PI / 2, look })

  // 影（高いほど うすく小さく）
  const zr = Math.min(1, b.z / 40)
  ctx.beginPath()
  ctx.ellipse(X(b.x), Y(b.y), BALL_R * k * (1 - zr * 0.3), BALL_R * k * 0.7 * (1 - zr * 0.3), 0, 0, Math.PI * 2)
  ctx.fillStyle = `rgba(0, 0, 0, ${0.4 - zr * 0.2})`
  ctx.fill()

  // ボール（高いほど上に、大きく）
  const r = BALL_R * k * (1 + b.z / 45)
  const bx = X(b.x)
  const by = Y(b.y) - b.z * k * 0.9
  drawSoftBall(ctx, bx, by, r)

  // ポンッ！の波紋と光の粒
  for (const bu of fx.bursts) {
    const t = bu.age / bu.life
    ctx.beginPath()
    ctx.arc(X(bu.x), Y(bu.y), (BALL_R * 1.1 + t * (bu.big ? 16 : 9)) * k, 0, Math.PI * 2)
    ctx.strokeStyle = bu.big ? `rgba(216, 240, 74, ${1 - t})` : `rgba(255, 241, 168, ${(1 - t) * 0.85})`
    ctx.lineWidth = Math.max(2, (bu.big ? 4 : 2.5) * (1 - t))
    ctx.stroke()
  }
  for (const sp of fx.sparks) {
    const t = sp.age / sp.life
    ctx.globalAlpha = 1 - t
    ctx.fillStyle = sp.color
    ctx.beginPath()
    ctx.arc(X(sp.x), Y(sp.y), Math.max(2, 1.4 * k * (1 - t * 0.5)), 0, Math.PI * 2)
    ctx.fill()
  }
  // 浮き上がる +1 / 節目ポップアップ
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const pop of fx.pops) {
    const t = pop.age / pop.life
    const ease = 1 - (1 - t) * (1 - t)
    const py = Y(pop.y) - (10 + ease * (pop.big ? 28 : 18)) * k
    const px = X(pop.x)
    const fs = Math.round((pop.big ? 22 : 16) * (0.9 + Math.sin(Math.min(1, t * 2) * Math.PI * 0.5) * 0.2))
    ctx.globalAlpha = 1 - t * t
    ctx.font = `900 ${fs}px 'Zen Maru Gothic', sans-serif`
    ctx.lineWidth = 4
    ctx.strokeStyle = '#154d36'
    ctx.strokeText(pop.text, px, py)
    ctx.fillStyle = pop.big ? '#d8f04a' : '#ffffff'
    ctx.fillText(pop.text, px, py)
  }
  ctx.globalAlpha = 1
}
