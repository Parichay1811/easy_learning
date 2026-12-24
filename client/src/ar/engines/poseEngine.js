/**
 * POSE — whole-body imitation, gestures, and instruction following.
 *
 *   Mirror Me              copy a body position shown by an avatar
 *   Copy My Gesture        wave / thumbs up / point / open palm / clap
 *   Personal Space Bubble  keep your body inside (or outside) a zone
 *   Follow Two / Three     hold a spoken instruction chain and carry it out
 *   Fast vs Slow           copy a movement *speed*, not a position
 *
 * Reading the body is done in core/bodyChecks.js, which is pure and tested
 * with made-up bodies. It measures in square units (so a wide laptop camera
 * and an upright phone agree), takes left and right from the body itself, and
 * leaves out what the camera cannot see. This engine adds what a child needs
 * on top: when part of them is out of the picture it says which part and how
 * to fix it ("Step back so I can see your arms"), and the clock waits; when
 * they are close it says which arm to move; and once they have the pose a
 * small wobble does not throw it away.
 *
 * One thing this engine deliberately does not do: read emotion from a face.
 * Facial movement is not a reliable measure of an internal state, so emotion
 * work lives in the scenario-based TAP games where the *situation* supplies the
 * answer.
 */
import { OUTCOME } from '../core/telemetry'
import { HoldTimer, MotionMeter } from '../core/interactions'
import {
  matchPosture, mirrorPosture, postureHint, framing, landmarksFor, actionDone, actionNeeds, ActionMemory,
  bodyOf, bodyCentre, MATCH, FRAMING_TEXT,
} from '../core/bodyChecks.js'
import { clamp, sample, shuffle, pick, aspectDist, layoutSlots, fitRadius } from '../core/geometry'
import { getSettings, accommodate } from '../core/settings'
import {
  drawSkeleton, drawZone, drawTarget, PALETTE, hexA, drawBanner,
} from '../core/draw'
import { POSE_BONES, HAND_BONES } from '../core/vision'
import { TrialMachine, handsFor, pointersFor, pulse } from './base'
import { resolveDifficulty } from '../core/adaptive'
import { getSet, getSets, sameSetAs, isSwatch } from '../content'
import { makeDeck } from './asks'
import { tPlay } from '../core/arText'
import { layoutAwayFrom } from '../core/arrival'

/**
 * Which gestures each game shows. Mirror Me is whole-arm body positions, Copy
 * My Gesture the hand signals people use; they used to share one list in one
 * fixed order, so the two games were the same round.
 */
const GESTURE_POOL = {
  imitate: (g) => (g.cats || []).includes('arms'),
  gesture: (g) => (g.cats || []).includes('hand'),
}

/** How long an action must be seen. A clap or a wave is a moment, a pose is held. */
const ACTION_HOLD_MS = { clap: 120, wave: 200, spin: 200 }
const DEFAULT_ACTION_HOLD_MS = 450

export function poseEngine(game) {
  const cfg = {
    trials: 8,
    /** 'imitate' | 'gesture' | 'bubble' | 'instructions' | 'speed' */
    mode: 'imitate',
    /** How long the posture must be held to count. */
    holdMs: 900,
    ...(game.config || {}),
  }

  let api = null
  let machine = null
  let hold = null
  let motion = null
  let targetSpec = null // the posture to match
  let targetItem = null
  let targetNeeds = null // landmarks the posture needs the camera to see
  let holding = false // matched last frame (the hysteresis state)
  let zone = null
  let steps = [] // instruction chain
  let stepIndex = 0
  let bestScore = 0
  let lastScore = 0
  let wantSpeed = null
  let speedSamples = []
  let instructionTargets = []
  let stepDoneAt = []
  let framingTip = null // what is out of the picture right now, if anything
  let framingSaidAt = -Infinity
  let hintShownAt = -Infinity
  let hintSaidAt = -Infinity
  let bodyDot = null // where the bubble game thinks the child is
  const memory = new ActionMemory()
  const gestureDeck = makeDeck()
  // Where the hands (or wrists) were last frame: "touch the star" targets are
  // put somewhere else, so a hand resting at the child's side cannot tick off
  // a touch step without a reach.
  let lastPointers = []
  let lastStage = null

  function buildTrial(index, level) {
    const s = getSettings()
    const spec = accommodate({ radius: level.targetSize ?? 0.11, windowMs: level.windowMs || 0, holdMs: cfg.holdMs }, s)
    const holdMs = clamp((level.holdMs ?? cfg.holdMs) * (s.extraTimeX || 1), 400, 5000)
    bestScore = 0
    lastScore = 0
    stepIndex = 0
    stepDoneAt = []
    speedSamples = []
    zone = null
    targetSpec = null
    targetItem = null
    targetNeeds = null
    holding = false
    instructionTargets = []
    framingTip = null
    hintShownAt = -Infinity
    bodyDot = null
    memory.reset()

    if (cfg.mode === 'imitate' || cfg.mode === 'gesture') {
      const all = getSet('gestures').filter((g) => g.posture)
      const mine = all.filter(GESTURE_POOL[cfg.mode] || (() => true))
      const pool = mine.length ? mine : all
      if (!pool.length) return null
      if (index === 0) gestureDeck.reset()
      targetItem = gestureDeck.draw(pool, api.rng)
      // One-armed gestures are shown with the arm this child plays with.
      const oneArm = !Object.keys(targetItem.posture).some((k) => k.startsWith('left'))
      targetSpec = oneArm && s.singleHand === 'left' ? mirrorPosture(targetItem.posture) : targetItem.posture
      targetNeeds = landmarksFor(targetSpec)
      // Progress drains no faster than it builds: a wobble out of the pose
      // costs a moment, not the whole hold.
      hold = new HoldTimer(holdMs, { decay: 1 })
      return {
        targetId: targetItem.id,
        radius: spec.radius,
        windowMs: clamp((spec.windowMs || 9000) * 1.6, 6000, 30000),
        holdMs,
        choiceCount: 1,
        promptText: cfg.mode === 'gesture' ? `Show me: ${targetItem.label}` : `Copy this: ${targetItem.label}`,
        promptSub: cfg.mode === 'gesture' ? 'Do what the figure is doing' : 'Make your arms match the figure',
        speakText: cfg.mode === 'gesture' ? `Show me ${targetItem.label}` : `Copy this position: ${targetItem.label}`,
        answerLabel: targetItem.label,
      }
    }

    if (cfg.mode === 'bubble') {
      // Alternate inside/outside so the child has to read the instruction each
      // time rather than settling into one behaviour.
      const wantInside = index % 2 === 0
      const radius = clamp(0.3 - (level.eccentricity ?? 1) * 0.06, 0.16, 0.32)
      zone = {
        shape: 'circle',
        x: 0.5,
        y: 0.5,
        radius,
        color: wantInside ? 'teal' : 'orange',
        label: wantInside ? 'Stay inside' : 'Stay outside',
        wantInside,
      }
      hold = new HoldTimer(holdMs * 1.6, { decay: 1 })
      return {
        targetId: wantInside ? 'inside' : 'outside',
        radius,
        windowMs: clamp((spec.windowMs || 12000) * 1.5, 8000, 30000),
        holdMs: holdMs * 1.6,
        choiceCount: 1,
        promptText: wantInside ? 'Keep your body INSIDE the bubble' : 'Keep your body OUTSIDE the bubble',
        promptSub: wantInside ? 'Stand so the dot on your chest is in the circle' : 'Step to the side, out of the circle',
        speakText: wantInside
          ? 'Keep your body inside the bubble'
          : 'Step to the side, so your body is outside the bubble',
        answerLabel: wantInside ? 'inside' : 'outside',
      }
    }

    if (cfg.mode === 'speed') {
      wantSpeed = index % 2 === 0 ? 'slow' : 'fast'
      motion = new MotionMeter(600)
      hold = new HoldTimer(holdMs * 2)
      return {
        targetId: wantSpeed,
        radius: spec.radius,
        windowMs: 14000,
        holdMs: holdMs * 2,
        choiceCount: 1,
        promptText: wantSpeed === 'slow' ? 'Move your arms VERY SLOWLY' : 'Move your arms FAST!',
        speakText: wantSpeed === 'slow' ? 'Move your arms very slowly' : 'Move your arms fast',
        answerLabel: wantSpeed,
      }
    }

    // 'instructions': a chain of 2-3 things to do in order, held in memory.
    const chainLength = clamp(level.steps ?? 2, 1, 3)
    // Seated play never asks a child to stand up or turn round.
    const actions = getSet('instructions').filter((i) => i.attrs?.check && !(s.seated && ['stand', 'spin'].includes(i.attrs.check)))
    // One kind of touch target per turn. A colour swatch is a plain circle and
    // the circle shape is itself red, so with both sets on screen "touch the
    // circle" and "touch the red one" each had more than one honest answer.
    const everyTouchable = getSets(cfg.touchSets || ['shapes', 'colors'])
    const touchPool = sameSetAs(everyTouchable, pick(everyTouchable, api.rng))
    const chain = []

    // Mix action steps with touch-a-target steps: a pure action chain is easy
    // to mime along with, while a touch step forces a real reach.
    const wantTouch = Math.min(chainLength, 1 + (chainLength > 2 ? 1 : 0))
    const touchItems = sample(touchPool, wantTouch, api.rng)
    // Never two actions with the same check in one chain ("reach up to the
    // sky" and "put both hands up" are the same movement).
    const actionItems = []
    for (const it of shuffle(actions, api.rng)) {
      if (actionItems.length >= chainLength - wantTouch) break
      if (actionItems.some((a) => a.attrs.check === it.attrs.check)) continue
      actionItems.push(it)
    }

    for (const it of touchItems) {
      // "Touch the red" is not a sentence; a colour needs its noun.
      const name = isSwatch(it) ? `${it.label.toLowerCase()} one` : it.label.toLowerCase()
      chain.push({ kind: 'touch', item: it, label: `touch the ${name}` })
    }
    for (const it of actionItems) chain.push({ kind: 'action', item: it, label: it.label.toLowerCase(), check: it.attrs.check })
    steps = shuffle(chain, api.rng)

    // Every touch target plus a couple of distractors, all on screen at once.
    const distractors = sample(
      touchPool.filter((t) => !touchItems.some((x) => x.id === t.id)),
      clamp((level.choices ?? 3) - wantTouch, 1, 4),
      api.rng
    )
    const all = shuffle([...touchItems, ...distractors], api.rng)
    const ecc = level.eccentricity ?? 1
    const radius = fitRadius(all.length, spec.radius)
    const slots = layoutAwayFrom(
      (e) => layoutSlots(all.length, api.reachBox(e), radius, api.rng),
      [ecc, Math.min(1, ecc + 0.3), 1],
      lastPointers,
      { stageW: lastStage?.stageW, stageH: lastStage?.stageH, clear: radius * 1.5 }
    )
    instructionTargets = all.map((item, i) => ({
      id: item.id,
      item,
      x: slots[i].x,
      y: slots[i].y,
      radius,
      color: item.attrs?.color || ['blue', 'green', 'orange', 'purple', 'pink'][i % 5],
      sprite: item.shape ? { kind: 'shape', value: item.shape } : item.emoji ? { kind: 'emoji', value: item.emoji } : { kind: 'text', value: item.text ?? item.label },
    }))

    const sentence = steps.map((st, i) => (i === 0 ? st.label : i === steps.length - 1 ? `then ${st.label}` : `${st.label}`)).join(', ')
    hold = new HoldTimer(holdForStep(steps[0]), { decay: 1 })

    return {
      targetId: steps.map((s2) => s2.item.id).join('+'),
      radius: spec.radius,
      windowMs: clamp((spec.windowMs || 16000) * 1.4, 10000, 40000),
      steps: steps.length,
      memorySpan: steps.length,
      choiceCount: instructionTargets.length,
      promptText: capitalise(sentence),
      speakText: sentence,
      answerLabel: sentence,
    }
  }

  function holdForStep(step) {
    if (!step || step.kind !== 'action') return DEFAULT_ACTION_HOLD_MS
    return ACTION_HOLD_MS[step.check] ?? DEFAULT_ACTION_HOLD_MS
  }

  function onPhase(phase, trial) {
    if (phase !== 'prompt' || !trial) return
    api.setPrompt({ main: trial.promptText, sub: trial.promptSub || '' })
    void api.say(trial.promptText, { main: trial.promptText, sub: trial.promptSub || '', speak: trial.speakText })
    // Instruction chains need the whole sentence heard before the child starts,
    // otherwise the task measures listening speed rather than memory.
    const wait = cfg.mode === 'instructions' ? 900 + trial.steps * 900 : 1100
    machine.clock.after(wait, () => machine.setPhase('respond'))
  }

  /** What the camera has to see for this turn (or this step of a chain). */
  function needNow() {
    if (targetNeeds) return targetNeeds
    if (cfg.mode === 'instructions') {
      const step = steps[stepIndex]
      return step?.kind === 'action' ? actionNeeds(step.check) : 'upper'
    }
    return 'upper'
  }

  /** The prompt to put back once the child is in the picture again. */
  function currentPrompt() {
    const t = machine.trial
    if (cfg.mode === 'instructions' && stepIndex > 0 && steps[stepIndex]) {
      return { main: `Now: ${capitalise(steps[stepIndex].label)}`, sub: `Step ${stepIndex + 1} of ${steps.length}` }
    }
    return { main: t.promptText, sub: t.promptSub || '' }
  }

  /** Tells the child what is out of the picture, at most every few seconds aloud. */
  function showFraming(tip, now) {
    const text = FRAMING_TEXT[tip] || FRAMING_TEXT.body
    const main = tPlay(`framing.${tip}.main`, text.main)
    const sub = tPlay(`framing.${tip}.sub`, text.sub)
    if (framingTip !== tip) api.setPrompt({ main, sub })
    framingTip = tip
    if (now - framingSaidAt > 6000) {
      framingSaidAt = now
      void api.say(main, { main, sub })
    }
  }

  const module = {
    requires: 'both',
    /**
     * The countdown asks to see the child rather than a hand. Copying a figure needs only
     * the head and the arms ('upper'), so it works sitting down and in a wheelchair.
     */
    needsBody: cfg.mode === 'imitate' || cfg.mode === 'gesture' ? 'upper' : true,

    difficultySnapshot() {
      const d = resolveDifficulty(game)
      return { ...d.level, promptStage: d.promptStage }
    },

    mount(a) {
      api = a
      machine = new TrialMachine({
        api,
        totalTrials: cfg.trials,
        build: buildTrial,
        onPhase,
        feedbackMs: 1300,
      })
      api.setHud({ total: cfg.trials })
      machine.next()
    },

    update(f) {
      if (!machine || machine.ended || !machine.trial) return
      const { frame, dt, now, stageW, stageH } = f
      const s = getSettings()
      machine.reach.step(handsFor(frame, s)[0] || null, now)
      lastPointers = pointersFor(frame, s)
      lastStage = { stageW, stageH }
      // Watched from the moment the instruction starts, so a child who gets
      // going before it has finished is not missed.
      if (cfg.mode === 'instructions' && frame.pose) memory.step(bodyOf(frame.pose), now)
      if (machine.phase !== 'respond') return

      // Is enough of the child in the picture for this turn? If not, say which
      // part and how to fix it, and stop the clock until they have.
      const fr = framing(frame.pose, needNow())
      if (!fr.ok) {
        machine.holdWindow(dt * 1000)
        showFraming(fr.tip, now)
        lastScore = 0
        holding = false
        return
      }
      if (framingTip) {
        framingTip = null
        api.setPrompt(currentPrompt())
      }

      if (machine.window?.expired()) {
        machine.resolve({
          accuracy: bestScore > 0.5 ? OUTCOME.NEAR : OUTCOME.OMISSION,
          timedOut: true,
          extra: { postureScore: round(bestScore, 3) },
          note: bestScore > 0.5 ? 'close-but-not-held' : null,
        })
        api.setPrompt({ main: bestScore > 0.5 ? 'So close!' : 'Have a look at the picture.', sub: '' })
        return
      }

      // ── imitate / gesture ──
      if (targetSpec) {
        // Getting into the pose needs MATCH.enter; staying in it only
        // MATCH.stay, so a wobble at the edge does not restart the hold.
        const m = matchPosture(frame.pose, targetSpec, { threshold: holding ? MATCH.stay : MATCH.enter })
        holding = m.matched
        lastScore = m.score
        bestScore = Math.max(bestScore, m.score)
        const { justCompleted } = hold.step(m.matched, dt)
        if (justCompleted) {
          machine.resolve({
            accuracy: OUTCOME.CORRECT,
            chosenId: targetItem.id,
            target: { x: 0.5, y: 0.4, color: 'green' },
            at: { x: 0.5, y: 0.4 },
            extra: { postureScore: round(bestScore, 3), holdBreaks: hold.breaks },
          })
          api.setPrompt({ main: 'That is it!', sub: targetItem.label })
          return
        }
        // Close but not there: one thing to change, written, and now and then said.
        if (!m.matched && m.score > 0.25 && now - hintShownAt > 2500) {
          const hint = postureHint(m.perJoint)
          if (hint) {
            hintShownAt = now
            const side = tPlay(`side.${hint.side}`, hint.side)
            const text = tPlay(`hint.${hint.key}`, hint.template, { side })
            api.setPrompt({ main: machine.trial.promptText, sub: text })
            if (now - hintSaidAt > 7000) {
              hintSaidAt = now
              void api.say(text, { main: machine.trial.promptText, sub: text })
            }
          }
        }
        return
      }

      // ── personal space bubble ──
      if (zone) {
        // The middle of the chest, in the same space the bubble is drawn in.
        const centre = bodyCentre(frame.pose)
        bodyDot = centre
        const inside = Boolean(centre) && aspectDist(centre, zone, stageW, stageH) <= zone.radius
        const ok = zone.wantInside ? inside : !inside
        lastScore = ok ? 1 : 0
        bestScore = Math.max(bestScore, ok ? 1 : 0)
        const { justCompleted, justBroke } = hold.step(ok, dt)
        if (justBroke) {
          api.sfx.tick()
          api.haptic('tick')
        }
        if (justCompleted) {
          machine.resolve({
            accuracy: OUTCOME.CORRECT,
            chosenId: machine.trial.targetId,
            target: { x: zone.x, y: zone.y, color: zone.color },
            at: { x: zone.x, y: zone.y },
            extra: { holdBreaks: hold.breaks, postureScore: 1 },
          })
          api.setPrompt({ main: 'Held it!', sub: zone.label })
        }
        return
      }

      // ── fast vs slow ──
      if (wantSpeed) {
        const mag = motion.step(frame.pose, now)
        speedSamples.push(mag)
        if (speedSamples.length > 240) speedSamples.shift()
        const ok = wantSpeed === 'slow' ? mag < 0.55 : mag > 1.5
        lastScore = clamp(wantSpeed === 'slow' ? 1 - mag / 1.4 : mag / 2.4, 0, 1)
        bestScore = Math.max(bestScore, lastScore)
        const { justCompleted } = hold.step(ok, dt)
        if (justCompleted) {
          const avg = speedSamples.reduce((a, b) => a + b, 0) / speedSamples.length
          machine.resolve({
            accuracy: OUTCOME.CORRECT,
            chosenId: wantSpeed,
            target: { x: 0.5, y: 0.4, color: 'green' },
            at: { x: 0.5, y: 0.4 },
            extra: { postureScore: round(bestScore, 3), movementMagnitude: round(avg, 3) },
          })
          api.setPrompt({ main: wantSpeed === 'slow' ? 'Beautifully slow!' : 'Wow, fast!', sub: '' })
        }
        return
      }

      // ── instruction chain ──
      const step = steps[stepIndex]
      if (!step) return
      let done = false
      if (step.kind === 'action') {
        done = actionDone(step.check, { pose: frame.pose, hands: frame.hands, memory })
      } else {
        const pointers = pointersFor(frame, s)
        const t = instructionTargets.find((x) => x.id === step.item.id)
        done = Boolean(
          t && pointers.some((p) => aspectDist(p, t, stageW, stageH) <= t.radius * 1.2)
        )
        // A touch on the WRONG target is a real error in a chain task, because
        // it means the instruction was not held correctly.
        if (!done) {
          const wrong = instructionTargets.find(
            (x) => x.id !== step.item.id && pointers.some((p) => aspectDist(p, x, stageW, stageH) <= x.radius * 1.1)
          )
          if (wrong && !step.warned) {
            step.warned = true
            api.sfx.neutral()
            api.haptic('neutral')
            api.setPrompt({ main: `Next: ${capitalise(step.label)}`, sub: `Step ${stepIndex + 1} of ${steps.length}` })
          }
        }
      }

      const { justCompleted } = hold.step(done, dt)
      if (justCompleted) {
        stepDoneAt.push(Math.round(now))
        stepIndex++
        hold.reset(holdForStep(steps[stepIndex]))
        memory.reset()
        api.sfx.collect(stepIndex)
        api.haptic('tap')
        if (stepIndex >= steps.length) {
          const cleanRun = steps.every((st) => !st.warned)
          machine.resolve({
            accuracy: cleanRun ? OUTCOME.CORRECT : OUTCOME.INCORRECT,
            feedbackAs: cleanRun ? OUTCOME.CORRECT : OUTCOME.NEAR,
            chosenId: machine.trial.targetId,
            target: { x: 0.5, y: 0.4, color: 'green' },
            at: { x: 0.5, y: 0.4 },
            note: cleanRun ? null : 'needed-reminder',
            extra: { stepLatenciesMs: stepDoneAt.join(',') },
          })
          api.setPrompt({ main: cleanRun ? 'All of them, in order!' : 'You did them all!', sub: '' })
        } else {
          api.setPrompt(currentPrompt())
        }
      }
    },

    render(f) {
      const { view, frame, now } = f
      if (!machine || !machine.trial) return
      const s = getSettings()
      const p = pulse(now)

      if (zone) {
        drawZone(view, zone, { active: lastScore > 0.5, highContrast: s.highContrast })
        // The point the game is judging, on the child's chest, so "inside" and
        // "outside" are something they can see.
        if (bodyDot && frame.pose) {
          const ctx = view.ctx
          ctx.save()
          ctx.beginPath()
          ctx.arc(view.px(bodyDot.x), view.py(bodyDot.y), view.pr(0.03), 0, Math.PI * 2)
          ctx.fillStyle = lastScore > 0.5 ? PALETTE.green : PALETTE.yellow
          ctx.fill()
          ctx.lineWidth = 3
          ctx.strokeStyle = 'rgba(3,7,18,0.8)'
          ctx.stroke()
          ctx.restore()
        }
      }

      for (const t of instructionTargets) {
        const isNext = steps[stepIndex]?.kind === 'touch' && steps[stepIndex].item.id === t.id
        drawTarget(view, t, {
          pulse: p,
          highlight: isNext && machine.prompt?.highlightTarget === true,
          dim: steps.slice(0, stepIndex).some((st) => st.item.id === t.id),
          reducedMotion: s.reducedMotion,
          highContrast: s.highContrast,
        })
      }

      // The model posture, drawn as a stick avatar beside the child.
      if (targetSpec && machine.phase !== 'feedback') {
        drawPostureAvatar(view, targetSpec, targetItem, holding ? 1 : lastScore, p, s)
      }

      if (wantSpeed) drawSpeedMeter(view, motion?.value() ?? 0, wantSpeed)

      // Match meter — the child can see themselves getting closer, which is the
      // difference between "copy this" being solvable and being a guess.
      if (targetSpec || zone || wantSpeed) drawHoldMeter(view, hold?.elapsed ?? 0, hold?.holdMs ?? 1, holding ? 1 : lastScore)

      if (frame.pose) {
        drawSkeleton(view, frame.pose.lm, POSE_BONES, {
          color: holding || lastScore > MATCH.enter ? hexA(PALETTE.green, 0.85) : 'rgba(255,255,255,0.5)',
          joints: true,
          lineWidth: Math.max(3, view.short * 0.008),
        })
      }
      if (framingTip && machine.phase === 'respond') {
        const text = FRAMING_TEXT[framingTip] || FRAMING_TEXT.body
        // Low on the picture: the instruction bar is at the top, and the
        // child's head and shoulders are in the middle.
        drawBanner(view, tPlay(`framing.${framingTip}.main`, text.main), { size: 0.055, y: 0.82, color: PALETTE.yellow })
      }
      if (s.showSkeleton) {
        for (const h of frame.hands) {
          drawSkeleton(view, h.lm, HAND_BONES, {
            color: h.side === 'left' ? 'rgba(46,230,208,0.5)' : 'rgba(255,217,61,0.5)',
          })
        }
      }

      if (steps.length > 1) drawStepChips(view, steps, stepIndex)
    },

    unmount() {
      machine = null
      targetSpec = null
      zone = null
      steps = []
      instructionTargets = []
    },
  }

  return module
}

const round = (v, dp = 0) => (v == null ? null : Math.round(v * 10 ** dp) / 10 ** dp)
const capitalise = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/**
 * A stick-figure avatar holding the target posture. Drawn from the same joint
 * spec the matcher uses, so what the child sees is exactly what is being
 * checked.
 */
function drawPostureAvatar(view, spec, item, score, p, s) {
  const ctx = view.ctx
  const sw = view.short * 0.07 // shoulder half-width in px
  // The panel is as wide and tall as this posture needs (arms out reach 3.5
  // half-widths), and the figure sits fully on the picture, below the top bar
  // and the instruction, raised hands included.
  const reach = Math.max(Math.abs(spec.leftWristSpread ?? 0.9), Math.abs(spec.rightWristSpread ?? 0.9))
  const halfW = Math.max(2.9, reach * 2 + 0.45)
  const above = Math.max(3.2, Math.max(spec.leftWristRise ?? 0, spec.rightWristRise ?? 0) * 2 + 0.55)
  const cx = Math.max(view.w * 0.15, sw * halfW + view.short * 0.02)
  const cy = Math.max(view.h * 0.34, (view.safeTop || 0) + sw * above + view.short * 0.02)
  const good = score > 0.72

  const shoulderL = { x: cx - sw, y: cy }
  const shoulderR = { x: cx + sw, y: cy }
  const hipL = { x: cx - sw * 0.7, y: cy + sw * 2.1 }
  const hipR = { x: cx + sw * 0.7, y: cy + sw * 2.1 }

  // Wrist positions from the rise/spread spec — the same normalised units the
  // matcher uses, so the picture cannot drift from the check.
  const wrist = (side) => {
    const rise = spec[`${side}WristRise`]
    const spread = spec[`${side}WristSpread`]
    const elbow = spec[`${side}Elbow`] ?? 160
    if (rise == null && spread == null) {
      // No wrist constraint: draw a neutral arm bent by the elbow angle.
      const dir = side === 'left' ? -1 : 1
      const bend = (1 - clamp(elbow / 180, 0, 1)) * sw * 1.2
      return { x: cx + dir * sw * 1.7, y: cy + sw * 1.5 - bend }
    }
    return {
      x: cx + (spread ?? (side === 'left' ? -1 : 1)) * sw * 2,
      y: cy - (rise ?? 0) * sw * 2,
    }
  }
  const wl = wrist('left')
  const wr = wrist('right')
  const el = { x: (shoulderL.x + wl.x) / 2 - sw * 0.25, y: (shoulderL.y + wl.y) / 2 }
  const er = { x: (shoulderR.x + wr.x) / 2 + sw * 0.25, y: (shoulderR.y + wr.y) / 2 }

  ctx.save()
  ctx.globalAlpha = s.reducedMotion ? 0.92 : 0.8 + p * 0.2

  // Panel behind the avatar so it reads against any room.
  ctx.fillStyle = 'rgba(6,12,28,0.6)'
  ctx.strokeStyle = good ? hexA(PALETTE.green, 0.8) : 'rgba(126,232,255,0.4)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.rect(cx - sw * halfW, cy - sw * above, sw * halfW * 2, sw * (above + 2.7))
  ctx.fill()
  ctx.stroke()

  ctx.strokeStyle = good ? PALETTE.green : '#7ee8ff'
  ctx.lineWidth = Math.max(4, sw * 0.2)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const line = (a, b) => {
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
  }
  line(shoulderL, shoulderR)
  line(shoulderL, hipL)
  line(shoulderR, hipR)
  line(hipL, hipR)
  line(shoulderL, el)
  line(el, wl)
  line(shoulderR, er)
  line(er, wr)
  // From the hips up only: the legs are never checked, so they are not shown.

  ctx.beginPath()
  ctx.arc(cx, cy - sw * 1.1, sw * 0.66, 0, Math.PI * 2)
  ctx.stroke()

  for (const w of [wl, wr]) {
    ctx.beginPath()
    ctx.arc(w.x, w.y, sw * 0.24, 0, Math.PI * 2)
    ctx.fillStyle = good ? PALETTE.green : '#7ee8ff'
    ctx.fill()
  }

  if (item?.label) {
    ctx.font = `800 ${sw * 0.5}px Fredoka, system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fff'
    ctx.fillText(item.label, cx, cy + sw * 4.2)
  }
  ctx.restore()
}

function drawHoldMeter(view, elapsed, total, score) {
  const ctx = view.ctx
  const w = view.w * 0.3
  const h = Math.max(9, view.short * 0.022)
  const x = view.w / 2 - w / 2
  const y = view.h * 0.93
  ctx.save()
  ctx.fillStyle = 'rgba(255,255,255,0.15)'
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = score > 0.72 ? PALETTE.green : score > 0.45 ? PALETTE.yellow : PALETTE.orange
  ctx.fillRect(x, y, w * clamp(elapsed / Math.max(total, 1), 0, 1), h)
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(x, y, w, h)
  ctx.font = `700 ${h * 0.9}px Fredoka, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.fillText(`${Math.round(clamp(score, 0, 1) * 100)}% match`, view.w / 2, y - h * 0.5)
  ctx.restore()
}

function drawSpeedMeter(view, mag, want) {
  const ctx = view.ctx
  const w = view.w * 0.34
  const h = Math.max(12, view.short * 0.03)
  const x = view.w / 2 - w / 2
  const y = view.h * 0.86
  // The band the child is aiming for, drawn on the meter so "slow" is a place
  // to get to rather than an abstract word.
  const bandFrom = want === 'slow' ? 0 : 0.62
  const bandTo = want === 'slow' ? 0.22 : 1
  ctx.save()
  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = hexA(PALETTE.green, 0.35)
  ctx.fillRect(x + w * bandFrom, y, w * (bandTo - bandFrom), h)
  const pos = clamp(mag / 2.4, 0, 1)
  ctx.fillStyle = pos >= bandFrom && pos <= bandTo ? PALETTE.green : PALETTE.yellow
  ctx.fillRect(x + w * pos - 3, y - 4, 6, h + 8)
  ctx.font = `700 ${h * 0.62}px Fredoka, system-ui, sans-serif`
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.fillText('slow', x, y - h * 0.35)
  ctx.textAlign = 'right'
  ctx.fillText('fast', x + w, y - h * 0.35)
  ctx.restore()
}

function drawStepChips(view, steps, done) {
  const ctx = view.ctx
  const fs = Math.max(10, view.short * 0.024)
  ctx.save()
  ctx.font = `700 ${fs}px Fredoka, system-ui, sans-serif`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const y = view.h * 0.975
  const widths = steps.map((s) => ctx.measureText(s.label).width + fs * 1.5)
  const total = widths.reduce((a, b) => a + b, 0) + (steps.length - 1) * fs * 0.4
  let x = view.w / 2 - total / 2
  steps.forEach((s, i) => {
    const w = widths[i]
    const complete = i < done
    const active = i === done
    ctx.fillStyle = complete ? hexA(PALETTE.green, 0.3) : active ? hexA(PALETTE.yellow, 0.28) : 'rgba(255,255,255,0.1)'
    ctx.fillRect(x, y - fs, w, fs * 2)
    ctx.fillStyle = complete ? '#8bf0b4' : active ? '#ffe38a' : 'rgba(255,255,255,0.6)'
    ctx.fillText(`${complete ? '✓ ' : ''}${s.label}`, x + w / 2, y)
    x += w + fs * 0.4
  })
  ctx.restore()
}
