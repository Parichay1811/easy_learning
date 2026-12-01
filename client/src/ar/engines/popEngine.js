/**
 * POP — a target appears somewhere in the child's reach; get to it.
 *
 * Three games, each with its own goal (they used to be the same game three
 * times over):
 *   Ball Pop               balloons float up from low down: pop each one
 *                          before it floats away (`drift: 'up'`)
 *   Whole-Body Number Hunt three numbers at once, high, low, left and right:
 *                          touch them in counting order, 1, 2, 3…
 *                          (`order: 'count'`)
 *   Reach Near & Far       one close to you, then one at the edge of your
 *                          reach, by turns; a far one has to be stretched for
 *                          and held (`nearFar: true`)
 *
 * This engine measures reaching, so it is careful about the two halves of a
 * reach: `latencyMs` is prompt → first intentional movement, `movementTimeMs`
 * is movement → contact. A child who orients instantly but moves slowly, and a
 * child who moves fast but takes a second to notice, produce completely
 * different rows here — and would produce an identical "reaction time" in a
 * naive implementation.
 *
 * And it has to *be* a reach. A target that appears where a hand already is
 * used to pop on the spot, so a hand left in the middle of the picture popped
 * a whole level-1 round without moving (the level-1 envelope is one central
 * spot). Such a target is now held until the hand has come away — see
 * core/arrival.js — and its time only starts once it has.
 */
import { OUTCOME } from '../core/telemetry'
import { layoutSlots, clamp, aspectDist, pathEfficiency, pick } from '../core/geometry'
import { getSettings, accommodate } from '../core/settings'
import {
  drawTarget, drawHandCursor, drawSkeleton, drawReachBox, PALETTE, colorOf, hexA,
} from '../core/draw'
import { HAND_BONES, POSE_BONES, POSE } from '../core/vision'
import {
  pointersFor, makeTargets, pulse, Trail, contactError, crossedMidline,
} from './base'
import { resolveDifficulty, recordTrialOutcome, describeStep } from '../core/adaptive'
import { getSets } from '../content'
import { ArrivalGate, layoutClearOf } from '../core/arrival'
import { tPlay } from '../core/arText'

export function popEngine(game) {
  const cfg = {
    spawns: 16,
    concurrent: 1,
    /** How long a target waits to be touched before it counts as missed. */
    lifetimeMs: 3200,
    /** Gap between one target vanishing and the next appearing. */
    gapMs: 420,
    sets: ['shapes'],
    spriteKind: 'shape',
    /** 'hand' for Ball Pop, 'both' for the whole-body version. */
    tracking: 'hand',
    /** Whole-body mode also accepts a wrist as the pointer and shows the skeleton. */
    wholeBody: false,
    /** Optional: only these items may appear (e.g. digits for the number hunt). */
    filter: null,
    /** 'up': the target floats upwards over its life (Ball Pop). */
    drift: null,
    /** 'count': the next number in counting order, among `decoys` other numbers. */
    order: null,
    decoys: 2,
    /** Alternate near and far targets; far ones are held for `farHoldMs`. */
    nearFar: false,
    farHoldMs: 600,
    ...(game.config || {}),
  }

  let api = null
  let level = null
  let prompt = null
  let promptStage = 'A'
  let radius = 0.11
  let live = [] // { target, bornAt, expiresAt, reach: {…} }
  let spawned = 0
  let resolved = 0
  let score = 0
  let streak = 0
  let bestStreak = 0
  let nextSpawnAt = 0
  let ended = false
  const trail = new Trail(18)
  const lastPointer = new Map() // side -> {x,y} for velocity when using wrists
  let introLine = { main: '', sub: '' }
  let heldHintQuietUntil = 0
  let countNext = 1 // Number Hunt: the number to find next

  function refreshDifficulty() {
    const d = resolveDifficulty(game)
    level = d.level
    prompt = d.prompt
    promptStage = d.promptStage
    const spec = accommodate(
      { radius: level.targetSize ?? 0.11, windowMs: cfg.lifetimeMs },
      getSettings()
    )
    radius = spec.radius
    return spec
  }

  function spawn(now, pointers, stageW, stageH) {
    const spec = refreshDifficulty()
    const ecc = level.eccentricity ?? 1
    // Reach Near & Far: by turns, close to the middle of the reach, then right
    // at its edge.
    const far = cfg.nearFar && spawned % 2 === 1
    const near = cfg.nearFar && !far
    const box = api.reachBox(near ? Math.min(ecc, 0.4) : ecc)
    const pool = cfg.filter ? getSets(cfg.sets).filter(cfg.filter) : getSets(cfg.sets)
    if (!pool.length) return

    // Number Hunt: the next number to count, plus a couple of other numbers.
    const items = []
    if (cfg.order === 'count') {
      const digits = pool.filter((i) => Number.isFinite(Number(i.text)) && Number(i.text) >= 1)
      const want = digits.find((d) => Number(d.text) === countNext) || pick(digits, api.rng)
      items.push(want)
      const others = digits.filter((d) => d.id !== want.id)
      for (let k = 0; k < cfg.decoys && others.length; k++) items.push(others.splice(Math.floor(api.rng() * others.length), 1)[0])
    } else {
      items.push(pick(pool, api.rng))
    }

    const placed = live.map((l) => l.target)
    const slots = []
    for (let k = 0; k < items.length; k++) {
      const taken = [...placed, ...slots]
      const oneSlot = () => {
        if (far) return [rimSpot(api.reachBox(1), radius, api.rng)]
        const low = cfg.drift === 'up' ? { ...box, minY: box.minY + (box.maxY - box.minY) * 0.5 } : box
        return [
          layoutSlots(1 + taken.length, low, radius, api.rng).find(
            (s) => taken.every((t) => Math.hypot(t.x - s.x, t.y - s.y) > radius * 2.4)
          ) || layoutSlots(1, low, radius, api.rng)[0],
        ]
      }
      // Somewhere the hand is not, when this level's reach envelope has such a
      // place. It is never widened to make one.
      const [slot] = layoutClearOf(oneSlot, pointers, { stageW, stageH, clear: radius * 1.6 })
      slots.push({ ...slot, radius })
    }

    // Response window: the lifetime, stretched by the extra-time accommodation.
    const lifetime = spec.windowMs || cfg.lifetimeMs
    const group = spawned
    items.forEach((item, k) => {
      const [t] = makeTargets([item], [slots[k]], {
        radius,
        spriteKind: cfg.spriteKind,
        captions: false,
      })
      t.id = `${item.id}-${spawned}-${k}`
      t.color = POP_COLORS[(spawned + k) % POP_COLORS.length]
      // Held if it has landed under a hand anyway (level 1's single spot).
      const gate = new ArrivalGate({ zoneScale: 1.35 })
      gate.watch([t], pointers, { stageW, stageH, now })
      live.push({
        target: t,
        gate,
        heldMs: 0,
        hinted: false,
        item,
        group,
        decoy: k > 0,
        far,
        holdAcc: 0,
        wrongFirst: false,
        startY: t.y,
        bornAt: now,
        expiresAt: now + lifetime,
        lifetime,
        movementStartAt: null,
        samples: [],
        peakSpeed: 0,
        handSide: null,
      })
    })
    spawned++
    api.sfx.appear((spawned % 5) * 2)
    api.haptic('hover')
    if (cfg.order === 'count') {
      const line = tPlay('count.find', 'Find {{n}}!', { n: countNext })
      api.setPrompt({ main: line, sub: tPlay('count.sub', 'Count up: 1, 2, 3…') })
      void api.say(String(countNext), { main: line })
    } else if (cfg.nearFar) {
      const line = far ? tPlay('nearFar.far', 'Far! Stretch and hold it') : tPlay('nearFar.near', 'Near! Touch it')
      api.setPrompt({ main: line, sub: '' })
    }
  }

  /** A spot right at the edge of the reach box, at a random angle (never straight down). */
  function rimSpot(box, r, rng) {
    const cx = (box.minX + box.maxX) / 2
    const cy = (box.minY + box.maxY) / 2
    const ang = -Math.PI * (0.05 + rng() * 0.9) // the upper half: high, left and right
    return {
      x: clamp(cx + Math.cos(ang) * (box.maxX - cx - r), box.minX + r, box.maxX - r),
      y: clamp(cy + Math.sin(ang) * (cy - box.minY - r), box.minY + r, box.maxY - r),
    }
  }

  function resolveOne(entry, outcome, pointer, now, stageW, stageH) {
    // A number found (or missed) takes its decoys with it.
    live = live.filter((l) => l !== entry && !(l.decoy && l.group === entry.group))
    resolved++
    // Touched another number first: right in the end, but not first time.
    if (outcome === OUTCOME.CORRECT && entry.wrongFirst) outcome = OUTCOME.INCORRECT
    if (cfg.order === 'count' && outcome !== OUTCOME.OMISSION) countNext = countNext >= 9 ? 1 : countNext + 1

    const latencyPipeline = api.pipelineLatency()
    const hit = outcome === OUTCOME.CORRECT
    const reached = hit || outcome === OUTCOME.INCORRECT // touched in the end
    const latencyMs =
      entry.movementStartAt == null
        ? null
        : Math.max(0, Math.round(entry.movementStartAt - entry.bornAt - latencyPipeline))
    const movementTimeMs =
      entry.movementStartAt == null ? null : Math.max(0, Math.round(now - entry.movementStartAt))

    api.recorder.trial({
      accuracy: outcome,
      promptLevel: promptStage,
      prompted: Boolean(prompt?.showAnimatedHand),
      targetId: entry.item.id,
      chosenId: reached ? entry.item.id : null,
      choices: 1 + (cfg.order === 'count' ? cfg.decoys : 0),
      latencyMs,
      movementTimeMs,
      totalMs: Math.max(0, Math.round(now - entry.bornAt - latencyPipeline)),
      pathEfficiency: pathEfficiency(entry.samples),
      peakSpeed: Math.round(entry.peakSpeed * 1000) / 1000,
      hand: entry.handSide,
      crossedMidline: pointer ? crossedMidline(lastFrame, pointer, entry.target) : null,
      contactError: reached ? contactError(pointer, entry.target, stageW, stageH) : null,
      targetRadius: entry.target.radius,
      windowMs: entry.lifetime,
      timedOut: !reached,
      note: outcome === OUTCOME.INCORRECT ? 'touched-another-number-first' : null,
      pipelineLatencyMs: latencyPipeline,
    })

    if (reached) {
      streak = hit ? streak + 1 : 0
      bestStreak = Math.max(bestStreak, streak)
      if (hit) score += 10 + Math.min(streak - 1, 5) * 2
      api.sfx.pop((streak % 6) * 2)
      api.haptic('correct')
      if (!getSettings().reducedMotion) {
        api.particles.burst(entry.target.x, entry.target.y, colorOf(entry.target.color))
      }
    } else {
      streak = 0
      api.sfx.neutral()
    }

    const fb = recordTrialOutcome(game, {
      accuracy: outcome,
      prompted: false,
      latencyMs,
      timedOut: !reached,
    })
    api.setHud({
      trial: resolved,
      total: cfg.spawns,
      score,
      streak,
      promptStage: fb.promptStage,
      step: describeStep(fb.stepped),
    })
    if (fb.stepped) api.recorder.event('difficultyStep', fb.stepped)

    nextSpawnAt = now + cfg.gapMs
    if (resolved >= cfg.spawns && !live.length) finish()
  }

  function finish() {
    if (ended) return
    ended = true
    api.finish({ outcome: 'completed', bestStreak, score })
  }

  let lastFrame = null

  /** How fast a pointer is moving (stage units a second). */
  function pointerSpeed(p, dt) {
    if (p.hand) return p.hand.speed ?? 0
    const prev = lastPointer.get(p.side)
    return prev && dt > 0 ? Math.hypot(p.x - prev.x, p.y - prev.y) / dt : 0
  }

  const module = {
    requires: cfg.wholeBody ? 'both' : 'hand',

    difficultySnapshot() {
      const d = resolveDifficulty(game)
      return { ...d.level, promptStage: d.promptStage }
    },

    mount(a) {
      api = a
      refreshDifficulty()
      api.setHud({ total: cfg.spawns, trial: 0, score: 0, streak: 0, promptStage })
      const line =
        cfg.order === 'count'
          ? tPlay('count.intro', 'Find the numbers in order: 1, then 2, then 3!')
          : cfg.nearFar
            ? tPlay('nearFar.intro', 'Touch the near ones. Stretch to the far ones and hold!')
            : cfg.drift === 'up'
              ? tPlay('balloons.intro', 'Pop the balloons before they float away!')
              : cfg.wholeBody
                ? 'Reach and touch every one — high, low, left and right!'
                : 'Touch each one as fast as you can!'
      introLine = { main: line, sub: cfg.wholeBody ? 'Use your whole body' : 'Use either hand' }
      heldHintQuietUntil = 0
      api.setPrompt(introLine)
      void api.say(line, { main: line })
      nextSpawnAt = api.clock.now() + 900
    },

    update(f) {
      if (ended) return
      lastFrame = f.frame
      const { frame, dt, now, stageW, stageH } = f
      const s = getSettings()
      const pointers = pointersFor(frame, s)
      trail.push(pointers[0])

      // ── spawn ──
      if (spawned < cfg.spawns && live.length < cfg.concurrent && now >= nextSpawnAt) {
        spawn(now, pointers, stageW, stageH)
      }

      // ── per-target kinematics and hit test ──
      for (const entry of [...live]) {
        // Track movement onset for THIS target's window.
        for (const p of pointers) {
          const prev = lastPointer.get(p.side)
          const speed = p.hand
            ? p.hand.speed
            : prev && dt > 0
              ? Math.hypot(p.x - prev.x, p.y - prev.y) / dt
              : 0
          if (speed > entry.peakSpeed) entry.peakSpeed = speed
          if (!entry.movementStartAt && speed >= 0.18) {
            entry.movementStartAt = now
            entry.handSide = p.side
          }
          if (entry.movementStartAt) {
            entry.samples.push({ x: p.x, y: p.y })
            if (entry.samples.length > 700) entry.samples.shift()
          }
        }

        // A target that appeared under a resting hand waits for that hand to
        // come away. Its clock, and the reach that gets measured, both start
        // from the moment it does — appearing beneath a finger is not a fair
        // "go", and the child must not lose time to it.
        if (entry.gate.any) {
          const freed = entry.gate.step([entry.target], pointers, { stageW, stageH, now })
          if (freed.length) {
            entry.bornAt = now
            entry.expiresAt = now + entry.lifetime
            entry.movementStartAt = null
            entry.samples = []
            entry.peakSpeed = 0
            if (entry.hinted) api.setPrompt(introLine)
          } else {
            entry.heldMs += dt * 1000
            if (entry.heldMs > HELD_HINT_MS && !entry.hinted) {
              entry.hinted = true
              api.setPrompt({ main: HELD_HINT, sub: '' })
              // Spoken, but not for every balloon: a hand that stays put would
              // hear nothing else all round.
              if (now >= heldHintQuietUntil) {
                heldHintQuietUntil = now + HELD_HINT_AGAIN_MS
                void api.say(HELD_HINT, { main: HELD_HINT })
              }
            }
          }
        }

        // Ball Pop: the balloon rises over its life, from low down towards the top.
        if (cfg.drift === 'up' && !entry.gate.any) {
          const age = clamp((now - entry.bornAt) / entry.lifetime, 0, 1)
          entry.target.y = Math.max(0.1, entry.startY - age * 0.4)
        }

        let hitPointer = null
        if (!entry.gate.any) {
          for (const p of pointers) {
            if (aspectDist(p, entry.target, stageW, stageH) > entry.target.radius * 1.2) continue
            // A balloon floating into a hand that is not moving has not been
            // popped by anyone: it takes a reach.
            if (cfg.drift === 'up' && pointerSpeed(p, dt) < 0.12) continue
            hitPointer = p
            break
          }
        }
        // Number Hunt: a number that is not next. Gently, once per touch.
        if (hitPointer && entry.decoy) {
          const main = live.find((l) => !l.decoy && l.group === entry.group)
          if (main) main.wrongFirst = true
          entry.gate.watch([entry.target], pointers, { stageW, stageH, now })
          entry.flashUntil = now + 500
          api.sfx.neutral()
          api.haptic('neutral')
          api.setPrompt({ main: tPlay('count.notYet', 'Find {{n}} first', { n: countNext }), sub: tPlay('count.sub', 'Count up: 1, 2, 3…') })
          continue
        }
        // Reach Near & Far: a far target is stretched for and held.
        if (entry.far) {
          entry.holdAcc = hitPointer ? entry.holdAcc + dt * 1000 : Math.max(0, entry.holdAcc - dt * 1000)
          if (hitPointer && entry.holdAcc < cfg.farHoldMs) hitPointer = null
        }
        if (hitPointer) {
          entry.handSide = hitPointer.side || entry.handSide
          resolveOne(entry, OUTCOME.CORRECT, hitPointer, now, stageW, stageH)
          continue
        }
        if (now >= entry.expiresAt && !entry.decoy) {
          resolveOne(entry, OUTCOME.OMISSION, null, now, stageW, stageH)
        }
      }

      for (const p of pointers) lastPointer.set(p.side, { x: p.x, y: p.y })
    },

    render(f) {
      const { view, frame, now } = f
      const s = getSettings()
      const p = pulse(now)

      if (s.showMetrics) {
        drawReachBox(view, api.reachBox(level?.eccentricity ?? 1), { label: 'reach' })
      }

      for (const entry of live) {
        // A shrinking rim shows the target's remaining life — a visible, fair
        // clock instead of a target that just disappears. Decoys have none.
        const remaining = clamp((entry.expiresAt - now) / entry.lifetime, 0, 1)
        if (!entry.decoy) drawLifeRing(view, entry.target, entry.far ? entry.holdAcc / cfg.farHoldMs : remaining, entry.far)
        if (cfg.drift === 'up') drawString(view, entry.target)
        drawTarget(view, entry.target, {
          pulse: p,
          highlight: !entry.decoy && (prompt?.highlightTarget === true || remaining > 0.9),
          wrong: entry.flashUntil > now,
          reducedMotion: s.reducedMotion,
          highContrast: s.highContrast,
        })
      }

      if (cfg.wholeBody && frame.pose && s.showSkeleton) {
        drawSkeleton(view, frame.pose.lm, POSE_BONES, {
          color: 'rgba(126,232,255,0.45)',
          joints: true,
          lineWidth: Math.max(3, view.short * 0.007),
        })
        // Wrists double as pointers in whole-body mode, so mark them clearly.
        for (const [idx, side] of [[POSE.LEFT_WRIST, 'left'], [POSE.RIGHT_WRIST, 'right']]) {
          const j = frame.pose.lm[idx]
          if (!j || (j.visibility ?? 1) < 0.45) continue
          const ctx = view.ctx
          ctx.save()
          ctx.beginPath()
          ctx.arc(view.px(j.x), view.py(j.y), view.pr(0.022), 0, Math.PI * 2)
          ctx.fillStyle = hexA(side === 'left' ? PALETTE.teal : PALETTE.yellow, 0.75)
          ctx.fill()
          ctx.restore()
        }
      }

      if (s.showSkeleton) {
        for (const h of frame.hands) {
          drawSkeleton(view, h.lm, HAND_BONES, {
            color: h.side === 'left' ? 'rgba(46,230,208,0.5)' : 'rgba(255,217,61,0.5)',
          })
        }
      }
      for (const h of frame.hands) {
        drawHandCursor(view, h, { trail: h === frame.hands[0] ? trail.points : null, reducedMotion: s.reducedMotion })
      }
    },

    onResume() {
      // Give every live target its full window back — being paused is not a miss.
      const now = api.clock.now()
      for (const entry of live) entry.expiresAt = now + entry.lifetime
      nextSpawnAt = Math.max(nextSpawnAt, now + 400)
    },

    unmount() {
      live = []
      ended = true
    },
  }

  return module
}

const POP_COLORS = ['blue', 'green', 'orange', 'pink', 'teal', 'purple', 'yellow']

/** How long a hand may rest on a held target before the game says what to do. */
const HELD_HINT_MS = 1200
const HELD_HINT_AGAIN_MS = 8000
const HELD_HINT = 'Move your hand away, then pop it!'


/**
 * The ring round a target: its remaining life, or (`filling`, a far target in
 * Reach Near & Far) how long it has been held, filling up in green.
 */
function drawLifeRing(view, target, remaining, filling = false) {
  const ctx = view.ctx
  const cx = view.px(target.x)
  const cy = view.py(target.y)
  const r = view.pr(target.radius) * 1.32
  ctx.save()
  ctx.lineWidth = Math.max(3, view.pr(target.radius) * 0.13)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(remaining, 0, 1))
  ctx.strokeStyle = filling
    ? hexA(PALETTE.green, 0.95)
    : remaining > 0.5
      ? hexA(PALETTE.teal, 0.9)
      : remaining > 0.22
        ? hexA(PALETTE.yellow, 0.9)
        : hexA(PALETTE.orange, 0.9)
  ctx.stroke()
  ctx.restore()
}

/** A balloon's string, hanging below it. */
function drawString(view, target) {
  const ctx = view.ctx
  const cx = view.px(target.x)
  const r = view.pr(target.radius)
  const top = view.py(target.y) + r
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.lineWidth = Math.max(1.5, r * 0.05)
  ctx.beginPath()
  ctx.moveTo(cx, top)
  ctx.quadraticCurveTo(cx + r * 0.25, top + r * 0.6, cx, top + r * 1.2)
  ctx.stroke()
  ctx.restore()
}
