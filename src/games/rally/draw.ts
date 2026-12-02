/** ラリーの絵（canvas）。コートは上から見た図で、上下どちらの人にも同じ向きで見せる */
import { SIDE_COLOR } from '../../core/players'
import type { Side } from '../../core/players'
import { COURT, serveHalf, toNet } from './court'
import { hand, MACHINE, SWING_TIME } from './engine'
import type { RallyEngine } from './engine'
import { predictLanding } from './physics'
import { drawPaddleArt } from '../../ui/paddleArt'
import type { PaddleLook } from '../../ui/paddleArt'
import { drawHawkArt } from '../../ui/hawkArt'
import type { Face } from '../../ui/Hawk'
import type { RallyFx } from './fx'

/**
 * ソフトテニスのラケットの大きさ（m）：全長68cm・頭の幅24cm、のど＋グリップ37cm（ui/paddleArt.ts と同じ比率）。
 * ルールは全長720mm以内（第16条）。土台の名残で名前は PADDLE。
 */
export const PADDLE = { length: 0.68, width: 0.24, grip: 0.37 }
/** 上から見るとラケットも人も小さすぎて見えないので、同じ倍率で大きく描く（形と比率はそのまま） */
const VIS = 2.2
/** ホークアイ先生（コンピューター）の色（バンダナの緑） */
const HAWK = '#1f8a5b'

export interface View {
  scale: number
  ox: number
  oy: number
}

/** 画面に見せる範囲（ダブルスの横の帯と、ベースラインの後ろでサービスを打つ所まで） */
const VIEW = { x0: -COURT.ALLEY - 1.2, x1: COURT.W + COURT.ALLEY + 1.2, y0: -3.2, y1: COURT.L + 3.2 }

/** topExtra：上に空ける分（m）。ねらって ストロークは、上の案内とボールマシンが重ならないように空ける */
export function makeView(w: number, h: number, topExtra = 0): View {
  const y0 = VIEW.y0 - topExtra
  const vw = VIEW.x1 - VIEW.x0
  const vh = VIEW.y1 - y0
  const scale = Math.min(w / vw, h / vh)
  return {
    scale,
    ox: (w - vw * scale) / 2 - VIEW.x0 * scale,
    oy: (h - vh * scale) / 2 - y0 * scale,
  }
}

export const toWorld = (v: View, x: number, y: number) => ({ x: (x - v.ox) / v.scale, y: (y - v.oy) / v.scale })

const C = {
  bg: '#fff3d9',
  out: '#1f5a42',
  court: '#2f8a5f',
  line: '#ffffff',
  net: '#12302b',
  /** 軟式球（縫い目のないゴムの球。公認球は白と黄。第15条） */
  ball: '#fff1a8',
  ballLine: '#b39a3e',
  shadow: 'rgba(0, 0, 0, 0.28)',
  target: 'rgba(255, 241, 168, 0.24)',
  /** 外れた球の × （オレンジ：自分の色） */
  miss: '#ff8a3d',
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

export interface DrawOptions {
  showLanding: boolean
  realRules: boolean
  /** ひとりで遊ぶ（上の文字も回さない） */
  solo?: boolean
  /** ホークアイ先生（相手・ボールマシンの係）の表情 */
  senseiFace?: Face
  /** ラケットの見た目（コレクション） */
  paddles?: [PaddleLook, PaddleLook]
  /** 手応えの演出（残像・はじけ・ゆれ） */
  fx?: RallyFx
}

export function drawRally(ctx: CanvasRenderingContext2D, w: number, h: number, v: View, e: RallyEngine, o: DrawOptions): void {
  const s = v.scale
  const X = (x: number) => v.ox + x * s
  const Y = (y: number) => v.oy + y * s

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h)
  bgGrad.addColorStop(0, '#fff7e6')
  bgGrad.addColorStop(1, '#f4e3c2')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, w, h)
  // 強く打ったときの ゆれ（背景の外側は ずらさない）
  const shake = o.fx?.offset() ?? { x: 0, y: 0 }
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) * 0.0055)
  ctx.save()
  ctx.translate(shake.x, shake.y)

  // まわり・コート（ダブルスの横の帯も描く。判定はシングルスのコート）
  const outX = X(VIEW.x0)
  const outY = Y(VIEW.y0)
  const outW = (VIEW.x1 - VIEW.x0) * s
  const outH = (VIEW.y1 - VIEW.y0) * s
  const outGrad = ctx.createLinearGradient(outX, outY, outX, outY + outH)
  outGrad.addColorStop(0, '#194d38')
  outGrad.addColorStop(0.5, '#215f46')
  outGrad.addColorStop(1, '#194d38')
  ctx.fillStyle = outGrad
  roundRect(ctx, outX, outY, outW, outH, 18)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.lineWidth = 2
  ctx.stroke()

  const A = COURT.ALLEY
  const cx0 = X(-A)
  const cy0 = Y(0)
  const cw = (COURT.W + A * 2) * s
  const ch = COURT.L * s
  const courtGrad = ctx.createLinearGradient(cx0, cy0, cx0, cy0 + ch)
  courtGrad.addColorStop(0, '#2a7d56')
  courtGrad.addColorStop(0.5, '#35986a')
  courtGrad.addColorStop(1, '#2a7d56')
  ctx.fillStyle = courtGrad
  ctx.fillRect(cx0, cy0, cw, ch)
  // オムニコート風のやわらかな芝・砂の帯（立体感）
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)'
  const bands = 6
  for (let i = 0; i < bands; i += 2) {
    ctx.fillRect(cx0, cy0 + (ch / bands) * i, cw, ch / bands)
  }

  // サービスのとき（ほんかく）：入れるべき対角のサービスコートを光らせる
  if (o.realRules && e.phase === 'serve' && e.opts.kind === 'versus') {
    const server = e.server
    const half = serveHalf(server, e.pointInGame())
    // サーバーが x の大きい側なら、相手コートの x の小さい側
    const xs = half === 'high' ? 0 : COURT.W / 2
    const ys = server === 0 ? COURT.NET_Y - COURT.SERVICE : COURT.NET_Y
    ctx.fillStyle = `rgba(216, 240, 74, ${0.18 + pulse * 0.12})`
    ctx.fillRect(X(xs), Y(ys), (COURT.W / 2) * s, COURT.SERVICE * s)
  }

  // ライン：ダブルスの外のサイドライン・シングルスのサイドライン・ベースライン・サービスライン・サービスセンターライン・センターマーク（第6条）
  ctx.strokeStyle = C.line
  ctx.lineWidth = Math.max(2, 0.06 * s)
  ctx.strokeRect(X(-A), Y(0), (COURT.W + A * 2) * s, COURT.L * s)
  ctx.beginPath()
  for (const x of [0, COURT.W]) {
    ctx.moveTo(X(x), Y(0))
    ctx.lineTo(X(x), Y(COURT.L))
  }
  for (const y of [COURT.NET_Y - COURT.SERVICE, COURT.NET_Y + COURT.SERVICE]) {
    ctx.moveTo(X(0), Y(y))
    ctx.lineTo(X(COURT.W), Y(y))
  }
  ctx.moveTo(X(COURT.W / 2), Y(COURT.NET_Y - COURT.SERVICE))
  ctx.lineTo(X(COURT.W / 2), Y(COURT.NET_Y + COURT.SERVICE))
  for (const [y0, y1] of [
    [0, 0.25],
    [COURT.L, COURT.L - 0.25],
  ]) {
    ctx.moveTo(X(COURT.W / 2), Y(y0))
    ctx.lineTo(X(COURT.W / 2), Y(y1))
  }
  ctx.stroke()

  // ネットとネットポスト（ポストは外側で 12.80m の間隔。第10条）
  const ny = Y(COURT.NET_Y)
  const post = (12.8 - COURT.W) / 2
  // ネットの影（コート上に奥行きを出す）
  ctx.fillStyle = 'rgba(10, 32, 24, 0.24)'
  ctx.fillRect(X(-post), ny + 0.08 * s, (COURT.W + post * 2) * s, 0.24 * s)
  ctx.fillStyle = C.net
  ctx.fillRect(X(-post), ny - 0.09 * s, (COURT.W + post * 2) * s, 0.18 * s)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(X(-post), ny - 0.035 * s, (COURT.W + post * 2) * s, 0.07 * s)
  for (const px of [-post, COURT.W + post]) {
    ctx.beginPath()
    ctx.arc(X(px), ny, 0.19 * s, 0, Math.PI * 2)
    ctx.fillStyle = C.net
    ctx.fill()
    ctx.beginPath()
    ctx.arc(X(px) - 0.04 * s, ny - 0.04 * s, 0.06 * s, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.fill()
  }

  // 落ちる場所の目印（小さい子が球の行き先をつかみやすいように）
  const b = e.ball
  if (o.showLanding && e.phase === 'play' && b.bounces === 0 && e.ballVisible) {
    const at = predictLanding(b)
    ctx.beginPath()
    ctx.ellipse(X(at.x), Y(at.y), 0.32 * s, 0.32 * s, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(255, 241, 168, 0.7)'
    ctx.lineWidth = Math.max(2, 0.05 * s)
    ctx.setLineDash([0.12 * s, 0.1 * s])
    ctx.stroke()
    ctx.setLineDash([])
  }

  // ねらって ストローク：的とボールマシン
  if (e.opts.kind === 'target') {
    const z = e.zone
    if (z && e.phase !== 'over') {
      const zx = X(z.x0)
      const zy = Y(z.y0)
      const zw = (z.x1 - z.x0) * s
      const zh = (z.y1 - z.y0) * s
      ctx.fillStyle = `rgba(216, 240, 74, ${0.22 + pulse * 0.14})`
      ctx.fillRect(zx, zy, zw, zh)
      ctx.strokeStyle = C.ball
      ctx.lineWidth = Math.max(2.5, 0.08 * s)
      ctx.setLineDash([0.25 * s, 0.15 * s])
      ctx.strokeRect(zx, zy, zw, zh)
      ctx.setLineDash([])
      // 的の中心の小さな照準マーク
      const zcx = zx + zw / 2
      const zcy = zy + zh / 2
      ctx.beginPath()
      ctx.arc(zcx, zcy, (0.28 + pulse * 0.08) * s, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(255, 241, 168, ${0.5 + pulse * 0.35})`
      ctx.lineWidth = Math.max(1.5, 0.04 * s)
      ctx.stroke()
    }
    // 外れた球の落ちた場所（×）。的とのずれが目で分かるように、次の球を送るまで残す
    const m = e.missAt
    if (m && e.phase !== 'over') {
      const k = 0.28 * s
      ctx.beginPath()
      ctx.moveTo(X(m.x) - k, Y(m.y) - k)
      ctx.lineTo(X(m.x) + k, Y(m.y) + k)
      ctx.moveTo(X(m.x) + k, Y(m.y) - k)
      ctx.lineTo(X(m.x) - k, Y(m.y) + k)
      ctx.strokeStyle = C.miss
      ctx.lineWidth = Math.max(3, 0.09 * s)
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.lineCap = 'butt'
    }
    drawMachine(ctx, X, Y, s, o.senseiFace ?? 'think')
  }

  // 選手とラケット（当たり判定の「とどく範囲」もうすく見せる）
  for (const side of [0, 1] as Side[]) {
    if (e.opts.kind === 'target' && side === 1) continue
    drawPlayer(ctx, X, Y, s, e, side, o.senseiFace ?? 'think', o.paddles?.[side])
  }

  o.fx?.drawUnder(ctx, X, Y, s)

  // 球（影で高さを見せる）
  if (e.ballVisible) {
    const r = 0.2
    const lift = Math.max(0, b.z)
    ctx.beginPath()
    ctx.ellipse(X(b.x + lift * 0.22), Y(b.y + lift * 0.22), r * s, r * 0.8 * s, 0, 0, Math.PI * 2)
    ctx.fillStyle = C.shadow
    ctx.fill()
    const rr = r * (1 + lift * 0.2) * s
    ctx.beginPath()
    ctx.arc(X(b.x), Y(b.y), rr, 0, Math.PI * 2)
    ctx.fillStyle = C.ball
    ctx.fill()
    ctx.lineWidth = Math.max(1.5, 0.03 * s)
    ctx.strokeStyle = C.ballLine
    ctx.stroke()
    // つや（軟式球は縫い目のないゴムの球）
    ctx.beginPath()
    ctx.arc(X(b.x) - rr * 0.32, Y(b.y) - rr * 0.32, rr * 0.28, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'
    ctx.fill()
  }
  o.fx?.drawOver(ctx, X, Y, s)
  ctx.restore()
}

type Px = (v: number) => number

function drawMachine(ctx: CanvasRenderingContext2D, X: Px, Y: Px, s: number, face: Face) {
  const w = 2.2
  const h = 1.0
  // マシンの係のホークアイ先生（マシンの右に立つ。打った球が入ると喜ぶ）
  drawHawkArt(ctx, face, X(MACHINE.x + 1.9), Y(MACHINE.y + h / 2 + 0.05), 1.7 * s)
  roundRect(ctx, X(MACHINE.x - w / 2), Y(MACHINE.y - h / 2), w * s, h * s, 0.18 * s)
  ctx.fillStyle = HAWK
  ctx.fill()
  ctx.lineWidth = Math.max(2, 0.05 * s)
  ctx.strokeStyle = '#154d36'
  ctx.stroke()
  // 球の出口
  ctx.fillStyle = '#154d36'
  ctx.fillRect(X(MACHINE.x - 0.16), Y(MACHINE.y + h / 2 - 0.02), 0.32 * s, 0.28 * s)
  ctx.fillStyle = '#ffffff'
  ctx.font = `900 ${Math.round(0.3 * s)}px 'Zen Maru Gothic', sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('ボールマシン', X(MACHINE.x), Y(MACHINE.y))
}

/**
 * 選手・腕・ラケット。人は上から見た肩と頭、ホークアイ先生（コンピューター）は原画の絵で描く。
 * 手は体の横（ラケットのある側）でグリップエンドを握る。ラケットは 構え→テイクバック→インパクト→フォロースルー と回す
 * （球が来る側＝engine の head の向きでフォアかバックか、swingT で振り）。
 * うすい帯が「とどく範囲」＝当たり判定。小さい子のレベルほど広い。
 * ラケットはいつも同じ形・比率（ui/paddleArt.ts）。
 */
function drawPlayer(ctx: CanvasRenderingContext2D, X: Px, Y: Px, s: number, e: RallyEngine, side: Side, face: Face, look?: PaddleLook) {
  const p = e.paddles[side]
  const n = toNet(side)
  const cpu = e.opts.cpu === side
  const color = cpu ? HAWK : SIDE_COLOR[side]

  // とどく範囲
  roundRect(ctx, X(p.x - p.width / 2), Y(p.y - 0.14), p.width * s, 0.28 * s, 0.14 * s)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)'
  ctx.fill()
  ctx.setLineDash([0.12 * s, 0.1 * s])
  ctx.lineWidth = Math.max(1.5, 0.03 * s)
  ctx.strokeStyle = color
  ctx.globalAlpha = 0.7
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.setLineDash([])

  // フォアかバックか：ラケットのある側（球の来る側）。何もないときは利き手の側（フォア）
  const toward = Math.sign(e.head[side]) || hand(side)
  // ラケットの向き（グリップから頭へ）。上から見たストロークの流れ：
  //   構え（頭は前・少し外）→ テイクバック（横から後ろへ引く）→ インパクト（横・ネットと平行に近い）
  //   → フォロースルー（前を通って反対側へ）
  const ready = Math.atan2(n, toward * 0.35)
  const takeBack = Math.atan2(-n * 0.5, toward)
  const impact = Math.atan2(n * 0.15, toward)
  const finish = Math.atan2(n * 0.7, -toward * 0.7)
  const u = e.swingT[side] > 0 ? 1 - e.swingT[side] / SWING_TIME : 0
  const b = e.ball
  const coming = e.phase === 'play' && e.state.lastHitter !== side && b.vy * n < 0
  const tHit = coming ? (p.y - b.y) / b.vy : Infinity
  /** 打つ動きにどれだけ入っているか（0＝構え、1＝テイクバックの終わり〜振り） */
  let k = 0
  let angle: number
  if (u > 0) {
    angle = lerpAngle(impact, finish, u)
    k = 1
  } else if (tHit > 0 && tHit < 0.7) {
    k = 1 - tHit / 0.7
    angle = lerpAngle(ready, takeBack, k)
  } else angle = ready
  const faceLen = (PADDLE.length - PADDLE.grip) * VIS
  const gripLen = PADDLE.grip * VIS
  const handOut = 0.34 * VIS
  // 打つときは、体ごと球の横に入る（ラケットの頭が、球の来る所＝head に届くように）
  const reachX = handOut + (gripLen + faceLen / 2) * Math.cos(Math.atan2(0.15, 1))
  const bx = p.x + k * (e.head[side] - toward * reachX)
  const by = p.y - n * 0.55
  // 肩と、グリップを握る手（体の横、少し前）
  const sx = bx + toward * 0.2 * VIS
  const sy = by
  const gx = bx + toward * handOut
  const gy = by + n * 0.14 * VIS
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  // 頭の中心：手（グリップエンド）から、のど＋グリップ と 頭の半分だけ先
  const hx = gx + dx * (gripLen + faceLen / 2)
  const hy = gy + dy * (gripLen + faceLen / 2)

  // 腕
  ctx.beginPath()
  ctx.moveTo(X(sx), Y(sy))
  ctx.lineTo(X(gx), Y(gy))
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(3, 0.08 * VIS * s)
  ctx.strokeStyle = cpu ? '#8a5428' : '#f2c7a0'
  ctx.stroke()

  if (cpu) {
    // ホークアイ先生（原画）。表情は試合の流れで変わる
    drawHawkArt(ctx, face, X(bx), Y(by + 0.32 * VIS), 0.95 * VIS * s)
  } else {
    // 人（上から見た肩と頭）
    ctx.beginPath()
    ctx.ellipse(X(bx), Y(by), 0.24 * VIS * s, 0.13 * VIS * s, 0, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
    ctx.lineWidth = Math.max(1.5, 0.03 * s)
    ctx.strokeStyle = '#12302b'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(X(bx), Y(by), 0.11 * VIS * s, 0, Math.PI * 2)
    ctx.fillStyle = '#4a3426'
    ctx.fill()
    ctx.stroke()
  }

  // スイングの風切り残像（フォロースルー中に弧を描く）
  if (u > 0 && u < 0.85) {
    const arcAlpha = (1 - u / 0.85) * 0.42
    const reachR = (gripLen + faceLen * 0.65) * s
    ctx.save()
    ctx.beginPath()
    ctx.arc(X(gx), Y(gy), reachR, impact, angle, toward * n < 0)
    ctx.strokeStyle = cpu ? `rgba(63, 208, 143, ${arcAlpha})` : `rgba(255, 248, 210, ${arcAlpha})`
    ctx.lineWidth = Math.max(3, faceLen * 0.42 * s * (1 - u * 0.5))
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.restore()
  }

  // ラケット（比率はくずさない）
  drawPaddleArt(ctx, { x: X(hx), y: Y(hy), faceLen: faceLen * s, angle, color: cpu ? '#e4262c' : color, look: cpu ? undefined : look })
}

/** 角度 a から b へ、近い回り方で t（0〜1）だけ進めた角度 */
export function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * Math.min(1, Math.max(0, t))
}
