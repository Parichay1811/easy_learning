/**
 * TAP — "touch the right one".
 *
 * The single most reusable interaction in the platform. With different content
 * and different `ask` functions it becomes Find & Touch, Read & Find, Listen &
 * Find, Repair the Sequence, Vanishing Target, Phonics Reach, Number Quantity
 * Match, Big/Small, Safe or Unsafe, Above/Below, Emotion Scenario and What
 * Should I Do — 15 activities, one engine.
 *
 * Trial structure:
 *   reveal? → prompt → respond → feedback
 *
 * `reveal` only exists for memory tasks (a stimulus is shown, then hidden).
 * `prompt` is where the instruction is given and, at prompt stages A/B, the
 * answer is demonstrated. `respond` is the only phase where a touch counts.
 *
 * Outcome rules, which are the clinically load-bearing part:
 *   - first-attempt correct                  → CORRECT
 *   - correct after a wrong touch             → INCORRECT (note: self-corrected),
 *                                               but the child *feels* the gentle
 *                                               "almost" cue, never a failure
 * A memory question (`recall` on the trial: What's Missing?, Vanishing Target)
 * is never demonstrated or highlighted from the start, whatever the prompt
 * stage: pointing at the answer leaves nothing to remember. Its help comes after
 * a wrong try or a long wait (recallHelp.js).
 *
 * A slow but correct answer is never an error, and there is no clock: when the
 * level's response window passes, the question is asked once more ("Take your
 * time") and the choices stay. The game never answers for the child. Only a turn
 * nobody has touched for two minutes is closed (TrialMachine's guard, OMISSION).
 *
 * A touch has to be a reach. A target that appears under a hand that is
 * already resting there is held until the hand comes away (core/arrival.js) —
 * otherwise a hand parked in the middle of the picture plays the round by
 * itself, most of all at level 1 where the one large target always lands in
 * the same central spot. Held is not wrong and not timed: the target waits.
 */
import { OUTCOME } from '../core/telemetry'
import { DwellSelector } from '../core/interactions'
import { ArrivalGate, layoutAwayFrom } from '../core/arrival'
import { layoutSlots, layoutRow, clamp, fitRadius, ROW_LIMIT } from '../core/geometry'
import { getSettings, accommodate } from '../core/settings'
import {
  drawTarget, drawHandCursor, drawSkeleton, drawDemoHand, roundRect, hexA, PALETTE,
} from '../core/draw'
import { HAND_BONES, POSE_BONES } from '../core/vision'
import {
  TrialMachine, pointersFor, handsFor, makeTargets, pulse, Trail,
  contactError, crossedMidline, spriteFor, RETRY_LINES, PRAISE_LINES,
} from './base'
import { resolveDifficulty } from '../core/adaptive'
import { speakPhoneme } from '../core/tts'
import { tPlay } from '../core/arText'
import { atLeastAsHard } from '../content'
import { RecallHelp } from './recallHelp.js'

/** The soonest a question is asked again while the child is thinking. */
const REMIND_MIN_MS = 9000

/** What's Missing?: how long the bag stays open with its gap before it closes and the choices appear. */
const GAP_LOOK_MS = 2600

/**
 * @param {object} game catalogue entry; `game.config` holds:
 *   trials         number of turns (default 10)
 *   makeTrial      (ctx) => TrialSpec — see asks.js for the built-in askers
 *   layout         'scatter' | 'row'  (row for anything order-like)
 *   spriteKind     'emoji' | 'text' | 'shape' | 'dots'
 *   captions       show the item name under each target
 *   retries        how many wrong touches before the trial closes (default 2)
 *   promptHoldMs   minimum time the instruction stays up before touches count
 *   minChoices     never fewer options than this, whatever the level says
 *                  (Read & Find and Listen & Find always offer four)
 *   minDistractors the easiest distractor setting this game may use, e.g.
 *                  'related' so a memory game's wrong answers are plausible
 */
export function tapEngine(game) {
  const cfg = {
    trials: 10,
    layout: 'scatter',
    spriteKind: 'emoji',
    captions: false,
    retries: 2,
    promptHoldMs: 700,
    ...(game.config || {}),
  }

  let api = null
  let machine = null
  let selector = null
  const trail = new Trail(16)
  let targets = []
  let revealItems = null
  let sceneGap = false // the bag is open with one thing gone; the choices are not up yet
  let help = null // RecallHelp for a memory question, null for the rest
  let demoPhase = 0
  let flashUntil = 0
  let feedbackTarget = null
  let feedbackKind = null
  let askAgainAt = 0 // game time at which a child who has not answered is asked once more
  // Where the hands were on the last frame, so a new layout can keep clear of
  // them, and the gate that holds whatever still lands underneath one.
  const gate = new ArrivalGate()
  let gatePending = false
  let gateWaitMs = 0
  let gateHintAt = HELD_HINT_MS
  let gateHinted = false
  let lastPointers = []
  let lastStage = null

  function buildTrial(index, level, prompt) {
    const s = getSettings()
    const spec = accommodate(
      {
        radius: level.targetSize ?? 0.11,
        windowMs: level.windowMs ?? 0,
        showMs: level.showMs ?? 1800,
      },
      s
    )

    const trial = cfg.makeTrial({
      index,
      level,
      prompt,
      rng: api.rng,
      api,
      choices: Math.max(level.choices ?? 3, cfg.minChoices ?? 0),
      distractorKind: atLeastAsHard(level.distractors ?? 'related', cfg.minDistractors),
    })
    if (!trial) return null

    const options = trial.options || []
    const ecc = level.eccentricity ?? 1
    const box = api.reachBox(ecc)
    // Six large bubbles cannot share a screen without touching, and touching
    // bubbles make a selection ambiguous — so the radius gives way to the
    // choice count rather than the other way round.
    const isRow = (trial.layout || cfg.layout) === 'row'
    const radius = fitRadius(options.length, spec.radius, isRow ? ROW_LIMIT : undefined)
    // A scatter is random anyway, so put the targets somewhere the hand is
    // not: in this level's envelope when it has room, otherwise in a wider part
    // of the child's own reach (core/arrival.js). A still hand must never be
    // sitting on the answer when it appears. A row is fixed by design; the
    // gate below covers that.
    const slots = isRow
      ? layoutRow(options.length, box, trial.rowY ?? 0.5, { radius })
      : layoutAwayFrom(
          (e) => layoutSlots(options.length, api.reachBox(e), radius, api.rng),
          [ecc, Math.min(1, ecc + 0.3), 1],
          lastPointers,
          { stageW: lastStage?.stageW, stageH: lastStage?.stageH, clear: radius * 1.5 }
        )

    targets = makeTargets(options, slots, {
      radius,
      spriteKind: trial.spriteKind || cfg.spriteKind,
      captions: trial.captions ?? cfg.captions,
      colors: trial.colors,
    })
    // Explicit per-option positions win (spatial-language trials need them).
    if (trial.positions) {
      trial.positions.forEach((p, i) => {
        if (!targets[i] || !p) return
        targets[i].x = clamp(p.x, 0.06, 0.94)
        targets[i].y = clamp(p.y, 0.08, 0.92)
        if (p.scale) targets[i].radius = radius * p.scale
      })
    }
    // Size-comparison trials draw the same object at two sizes; the size *is*
    // the discriminator, so it is set per target rather than per level.
    if (trial.scaleById) {
      for (const t of targets) {
        const k = trial.scaleById[t.id]
        if (k) t.radius = clamp(radius * k, 0.05, 0.22)
      }
    }
    // A backdrop object (the anchor in a spatial trial) is drawn but not tappable.
    for (const t of targets) if (t.item?.disabled) t.disabled = true

    selector = new DwellSelector({ dwellMs: spec.dwellMs })
    revealItems = trial.reveal ? trial.reveal.items || [trial.reveal.item] : null
    sceneGap = false
    help = trial.recall ? new RecallHelp({ hasScene: Boolean(trial.scene) }) : null
    demoPhase = 0
    feedbackTarget = null
    feedbackKind = null
    // The options are not on screen until any memory reveal has finished, so
    // the gate is armed by the first frame that can actually see them.
    gate.reset()
    gatePending = true
    gateWaitMs = 0
    gateHintAt = HELD_HINT_MS
    gateHinted = false

    return {
      ...trial,
      targetId: trial.targetId,
      radius,
      // No time limit: the game used to show the answer when the level's response window
      // ran out, so a child who was still thinking was answered for. The window now only
      // sets when the question is asked again (askAgain).
      windowMs: 0,
      remindMs: spec.windowMs > 0 ? Math.max(spec.windowMs, REMIND_MIN_MS) : 0,
      showMs: Math.round(spec.showMs * (trial.showScale || 1)),
      choiceCount: options.length,
      distractorCount: Math.max(0, options.length - 1),
      hasReveal: Boolean(trial.reveal),
    }
  }

  /** Still thinking: the same question once more, and all the time they need. */
  function askAgain(trial) {
    const said = api.say(trial.promptText, {
      main: trial.promptText,
      sub: tPlay('tap.takeYourTime', 'Take your time'),
      speak: trial.speakText,
    })
    if (trial.phoneme) {
      Promise.resolve(said).then(() => {
        if (machine && !machine.ended && machine.trial === trial && machine.phase === 'respond') void speakPhoneme(trial.phoneme)
      })
    }
  }

  /** The line under a memory question once some help is out. */
  function helpSub(trial) {
    return trial.scene && help?.sceneOpen
      ? tPlay('missing.lookAgain', 'Look in the bag again. What is not there?')
      : trial.promptText
  }

  /** The bag closes and the choices come up: from here it is memory. */
  function closeBag(trial) {
    sceneGap = false
    revealItems = null
    api.setPrompt({ main: trial.promptText, sub: tPlay('missing.touch', 'Touch the one that fell out') })
    machine.clock.after(cfg.promptHoldMs, () => machine.setPhase('respond'))
  }

  function onPhase(phase, trial) {
    if (!trial) return
    if (phase === 'respond') help?.start(machine.clock.now())
    if (phase === 'respond') askAgainAt = trial.remindMs ? machine.clock.now() + trial.remindMs : Infinity
    if (phase === 'prompt') {
      if (trial.hasReveal) {
        // Memory task: show the stimulus by itself first, then hide it.
        api.setPrompt({ main: trial.revealPrompt || 'Look carefully…', sub: '' })
        void api.say(trial.revealSpeak || trial.revealPrompt || 'Look carefully', {
          main: trial.revealPrompt || 'Look carefully…',
        })
        machine.clock.after(trial.showMs, () => {
          api.sfx.whoosh()
          if (trial.scene) {
            // First the bag with its gap and nothing to choose from, then the choices
            // beside a closed bag. With both up at once the answer was simply the one
            // choice that was not in the picture.
            sceneGap = true
            api.say(trial.promptText, {
              main: trial.promptText,
              sub: tPlay('missing.stillIn', 'Look what is still in the bag'),
              speak: trial.speakText,
            })
            machine.clock.after(GAP_LOOK_MS, () => closeBag(trial))
            return
          }
          revealItems = null
          api.say(trial.promptText, { main: trial.promptText, sub: trial.promptSub, speak: trial.speakText })
          machine.clock.after(cfg.promptHoldMs, () => machine.setPhase('respond'))
        })
        return
      }
      const said = api.say(trial.promptText, {
        main: trial.promptText,
        sub: trial.promptSub,
        speak: trial.speakText,
      })
      // Some questions are a sound (a phoneme rather than a word). It is said
      // once the sentence has finished: the narrator speaks one thing at a
      // time, so starting it on a timer used to cut the sentence off.
      if (trial.phoneme) {
        Promise.resolve(said).then(() => {
          if (machine && !machine.ended && machine.trial === trial) void speakPhoneme(trial.phoneme)
        })
      }
      machine.clock.after(cfg.promptHoldMs, () => machine.setPhase('respond'))
    }
  }

  /**
   * Laterality trials ("touch it with your LEFT hand") are only correct when
   * the named hand arrives. The wrong hand on the right target is a genuine
   * body-awareness error, not a miss — so it is recorded as incorrect with the
   * reason attached, and the child is told which hand to use.
   */
  function handMismatch(trial, pointer) {
    if (!trial.requireHand || !pointer?.side) return false
    return pointer.side !== trial.requireHand
  }

  const module = {
    requires: 'hand',

    difficultySnapshot() {
      const { level, promptStage } = resolveDifficulty(game)
      return { ...level, promptStage }
    },

    mount(a) {
      api = a
      machine = new TrialMachine({
        api,
        totalTrials: cfg.trials,
        build: buildTrial,
        onPhase,
        feedbackMs: 1000,
      })
      api.setHud({ total: cfg.trials, trial: 0, score: 0, streak: 0 })
      machine.next()
    },

    update(f) {
      if (!machine || machine.ended) return
      const { frame, dt, now, stageW, stageH } = f
      const s = getSettings()
      const pointers = pointersFor(frame, s)
      const hands = handsFor(frame, s)
      trail.push(pointers[0])

      demoPhase = (demoPhase + dt / 1.6) % 1

      // Hold any option that appeared under a resting hand; let go of it once
      // the hand has come away. Runs in every phase: reaching for the answer
      // while the instruction is still being given is a real reach and counts.
      lastPointers = pointers
      lastStage = { stageW, stageH }
      const where = { stageW, stageH, now }
      if (gatePending && !revealItems) {
        gate.watch(targets, pointers, where)
        gatePending = false
      } else if (!gatePending) {
        const freed = gate.step(targets, pointers, where)
        if (freed.length && gateHinted && !gate.any && machine.phase === 'respond') {
          // They came away: put the question back in place of the hint.
          api.setPrompt({ main: machine.trial.promptText, sub: machine.trial.promptSub || '' })
        }
      }

      if (machine.phase !== 'respond') {
        machine.reach.step(hands[0] || null, now)
        return
      }

      machine.reach.step(hands[0] || null, now)

      // A hand that stays put on a held target would otherwise be looking at a
      // bubble that does nothing. Say what to do — once, and not at once.
      if (gate.any) {
        gateWaitMs += dt * 1000
        if (gateWaitMs > gateHintAt) {
          gateHinted = true
          // Said again every so often for as long as the hand stays: a child
          // who missed it the first time would otherwise be left with nothing.
          gateHintAt = gateWaitMs + HELD_HINT_AGAIN_MS
          void api.say(HELD_HINT, { main: HELD_HINT, sub: machine.trial.promptText })
        }
      }

      const res = selector.step(targets, pointers, {
        dt, now, stageW, stageH, isHeld: (id) => gate.isHeld(id),
      })

      // Thinking takes as long as it takes: ask again now and then, never answer for them.
      if (now >= askAgainAt && !res.selected) {
        askAgainAt = now + machine.trial.remindMs * 1.5
        if (!gate.any) askAgain(machine.trial)
      }

      // A long wait on a memory question brings its help out a step at a time.
      if (help && !res.selected && !gate.any && help.tick(now) && help.sceneOpened) {
        const look = helpSub(machine.trial)
        void api.say(look, { main: machine.trial.promptText, sub: look })
      }

      if (res.selected) {
        const chosen = res.selected
        const wrongHand = handMismatch(machine.trial, res.pointer)
        const isRight = chosen.id === machine.trial.targetId && !wrongHand
        const err = contactError(res.pointer, chosen, stageW, stageH)
        const cross = crossedMidline(frame, res.pointer, chosen)
        machine.attempts = (machine.attempts || 0) + 1

        if (wrongHand && chosen.id === machine.trial.targetId && machine.attempts < cfg.retries) {
          // Right target, wrong hand: re-open the trial with an explicit cue.
          flashUntil = now + 450
          api.sfx.neutral()
          api.haptic('neutral')
          const line = `Try your ${machine.trial.requireHand} hand.`
          api.setPrompt({ main: line, sub: machine.trial.promptText })
          void api.say(line, { main: line, sub: machine.trial.promptText })
          askAgainAt = Math.max(askAgainAt, now + (machine.trial.remindMs || Infinity))
          machine.clock.after(500, () => selector?.unlock(chosen.id))
          return
        }

        if (isRight) {
          feedbackTarget = chosen
          feedbackKind = 'correct'
          const firstTime = machine.attempts === 1
          machine.resolve({
            accuracy: firstTime ? OUTCOME.CORRECT : OUTCOME.INCORRECT,
            feedbackAs: firstTime ? OUTCOME.CORRECT : OUTCOME.NEAR,
            chosenId: chosen.id,
            target: chosen,
            contactError: err,
            crossedMidline: cross,
            prompted: help ? help.given : undefined,
            note: firstTime ? null : 'self-corrected',
            at: { x: chosen.x, y: chosen.y },
          })
          api.setPrompt({
            main: firstTime
              ? PRAISE_LINES[machine.streak % PRAISE_LINES.length]
              : 'You found it!',
            sub: machine.trial.answerLabel || '',
          })
        } else if (machine.attempts >= cfg.retries) {
          // Out of tries: show the answer rather than leave them guessing.
          feedbackTarget = targets.find((t) => t.id === machine.trial.targetId)
          feedbackKind = 'reveal'
          machine.resolve({
            accuracy: OUTCOME.INCORRECT,
            chosenId: chosen.id,
            target: feedbackTarget,
            contactError: err,
            crossedMidline: cross,
            prompted: help ? help.given : undefined,
            note: wrongHand ? 'wrong-hand' : null,
            at: { x: chosen.x, y: chosen.y },
          })
          const why = machine.trial.answerWhy
          api.setPrompt({
            main: 'Here it is.',
            sub: why || machine.trial.answerLabel || '',
          })
          void api.say(why || `This one is ${machine.trial.answerLabel || 'the answer'}`, {
            main: 'Here it is.',
            sub: why || machine.trial.answerLabel || '',
          })
        } else {
          // Neutral reset — no buzzer, no lost points, target stays available.
          flashUntil = now + 450
          api.sfx.neutral()
          api.haptic('neutral')
          const line = RETRY_LINES[machine.attempts % RETRY_LINES.length]
          help?.wrongTry(now)
          const sub = helpSub(machine.trial)
          api.setPrompt({ main: line, sub })
          void api.say(line, { main: line, sub })
          // Re-arm after a beat so the same accidental hover cannot fire twice.
          askAgainAt = Math.max(askAgainAt, now + (machine.trial.remindMs || Infinity))
          machine.clock.after(500, () => selector?.unlock(chosen.id))
        }
      }
    },

    render(f) {
      const { view, frame, now } = f
      if (!machine || !machine.trial) return
      const s = getSettings()
      const p = pulse(now)
      const trial = machine.trial
      const stage = machine.prompt || {}

      // A scene the question is about (What's Missing's school bag): drawn in
      // full while the child looks, with a gap where the missing thing was, then
      // closed until the child has needed help.
      if (trial.scene) {
        const over = machine.phase === 'feedback'
        drawScene(view, trial.scene, {
          gap: !over && (sceneGap || !revealItems),
          closed: !over && !revealItems && !help?.sceneOpen,
          p,
          s,
        })
      }

      // Memory reveal: only the stimulus, centred and large. (A scene shows
      // its own items, above.)
      if (revealItems && !trial.scene) {
        const box = api.reachBox(0.5)
        const slots = layoutRow(revealItems.length, box, 0.5)
        revealItems.forEach((item, i) => {
          drawTarget(
            view,
            {
              id: `reveal-${i}`,
              x: slots[i].x,
              y: slots[i].y,
              radius: trial.radius * 1.35,
              color: item.attrs?.color || PALETTE_FOR(i),
              sprite: revealSprite(item, trial.spriteKind || cfg.spriteKind),
              caption: trial.captions ?? cfg.captions ? item.label : null,
            },
            { pulse: p, highlight: true, reducedMotion: s.reducedMotion, highContrast: s.highContrast }
          )
        })
      } else if (!revealItems) {
        const responding = machine.phase === 'respond'
        const mayShowAnswer = !help || help.mayShowAnswer
        const highlightAnswer =
          machine.phase !== 'feedback' &&
          mayShowAnswer &&
          (stage.highlightTarget === true ||
            (stage.highlightTarget === 'brief' && machine.phaseElapsed < 1400))

        for (const t of targets) {
          const isAnswer = t.id === trial.targetId
          drawTarget(view, t, {
            progress: responding ? selector.progressOf(t.id) : 0,
            hover: responding && selector.hovered === t.id,
            highlight: highlightAnswer && isAnswer,
            pulse: p,
            correct: feedbackKind && isAnswer && machine.phase === 'feedback',
            wrong:
              machine.phase === 'feedback' &&
              feedbackKind === 'reveal' &&
              !isAnswer &&
              t.id === machine.lastChosenId,
            dim: machine.phase === 'feedback' && !isAnswer,
            reducedMotion: s.reducedMotion,
            highContrast: s.highContrast,
          })
        }

        // Prompt stage A: an animated hand travels to the answer.
        if (stage.showAnimatedHand && mayShowAnswer && machine.phase !== 'feedback' && !s.reducedMotion) {
          const answer = targets.find((t) => t.id === trial.targetId)
          if (answer) {
            drawDemoHand(view, { x: answer.x, y: 0.94 }, { x: answer.x, y: answer.y + 0.05 }, demoPhase)
          }
        }
      }

      // The child's own body, so the reach feels embodied rather than abstract.
      if (s.showSkeleton) {
        for (const h of frame.hands) {
          drawSkeleton(view, h.lm, HAND_BONES, {
            color: h.side === 'left' ? 'rgba(46,230,208,0.5)' : 'rgba(255,217,61,0.5)',
            alpha: 0.6,
          })
        }
        if (frame.pose && game.showBody) {
          drawSkeleton(view, frame.pose.lm, POSE_BONES, { color: 'rgba(255,255,255,0.28)' })
        }
      }

      for (const h of frame.hands) {
        drawHandCursor(view, h, {
          trail: h === frame.hands[0] ? trail.points : null,
          reducedMotion: s.reducedMotion,
        })
      }

      if (now < flashUntil && !s.reducedMotion) {
        const k = (flashUntil - now) / 450
        view.ctx.save()
        view.ctx.fillStyle = `rgba(255,255,255,${0.1 * k})`
        view.ctx.fillRect(0, 0, view.w, view.h)
        view.ctx.restore()
      }
    },

    onPause() {
      // Nothing to do: the clock stops, so windows and timers freeze on their own.
    },

    unmount() {
      selector?.reset()
      gate.reset()
      targets = []
      machine = null
    },
  }

  return module
}

/** How long a hand may rest on a held target before the game says what to do. */
const HELD_HINT_MS = 1500
const HELD_HINT_AGAIN_MS = 8000
const HELD_HINT = 'Take your hand away, then touch it.'

/**
 * The thing a question is about, drawn behind the choices. Only the school bag
 * so far: its items in a bag-shaped panel near the top, every one while the
 * child looks, then the same bag with a "?" in the gap. `closed` covers what is
 * still in it, so the choices underneath cannot simply be checked against it.
 */
function drawScene(view, scene, { gap, closed, p, s }) {
  if (scene.kind !== 'bag') return
  const ctx = view.ctx
  const items = scene.items || []
  const left = view.w * 0.14
  const right = view.w * 0.86
  const w = right - left
  const handleR = Math.min(w * 0.12, view.short * 0.07)
  // Below the instruction bar, handle and all.
  const top = Math.max(view.h * 0.14, (view.safeTop || 0) + view.short * 0.03) + handleR
  const bottom = view.h * 0.68
  if (bottom - top < view.short * 0.18) return
  const h = bottom - top
  const cols = items.length <= 4 ? items.length : Math.ceil(items.length / 2)
  const rows = items.length <= 4 ? 1 : 2
  const r = Math.min(view.short * 0.085, w / (cols * 2.5), (h * 0.78) / (rows * 2.7))

  ctx.save()
  // The bag: a body, a flap line and a handle, in a colour no option uses.
  ctx.lineWidth = Math.max(4, view.short * 0.012)
  ctx.strokeStyle = 'rgba(255,190,120,0.9)'
  ctx.beginPath()
  ctx.arc(left + w / 2, top + handleR * 0.2, handleR, Math.PI, 0)
  ctx.stroke()
  ctx.fillStyle = 'rgba(120,64,24,0.62)'
  roundRect(ctx, left, top, w, h, view.short * 0.04)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,190,120,0.45)'
  ctx.beginPath()
  ctx.moveTo(left + view.short * 0.03, top + h * 0.16)
  ctx.lineTo(right - view.short * 0.03, top + h * 0.16)
  ctx.stroke()
  const fs = Math.max(12, view.short * 0.032)
  ctx.font = `800 ${fs}px Fredoka, system-ui, sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.fillText(`🎒 ${scene.label || ''}`.trim(), left + fs * 0.7, top + h * 0.08)
  ctx.restore()

  const innerTop = top + h * 0.2
  const innerH = h * 0.8
  items.forEach((item, i) => {
    const row = rows === 1 ? 0 : Math.floor(i / cols)
    const inRow = rows === 1 ? items.length : row === 0 ? cols : items.length - cols
    const col = rows === 1 ? i : i - row * cols
    const cx = left + (w * (col + 0.5)) / inRow
    const cy = innerTop + (innerH * (row + 0.5)) / rows
    const t = {
      id: `scene-${i}`,
      x: cx / view.w,
      y: cy / view.h,
      radius: r / view.short,
      color: PALETTE_FOR(i),
      sprite: spriteFor(item, 'emoji'),
      caption: item.label,
    }
    if (gap && i === scene.hole) {
      // The gap: a dashed ring and a question mark where the missing thing sat.
      ctx.save()
      ctx.setLineDash([view.short * 0.012, view.short * 0.01])
      ctx.lineWidth = Math.max(3, view.short * 0.008)
      ctx.strokeStyle = hexA(PALETTE.yellow, 0.9)
      ctx.beginPath()
      ctx.arc(cx, cy, r * (1 + (s.reducedMotion ? 0 : p * 0.06)), 0, Math.PI * 2)
      ctx.stroke()
      ctx.font = `800 ${r * 1.1}px Fredoka, system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = hexA(PALETTE.yellow, 0.95)
      ctx.fillText('?', cx, cy)
      ctx.restore()
      return
    }
    if (closed) {
      // Something is still in this place; what it was is for the child to remember.
      ctx.save()
      ctx.fillStyle = 'rgba(255,222,180,0.32)'
      ctx.strokeStyle = 'rgba(255,222,180,0.6)'
      ctx.lineWidth = Math.max(2, view.short * 0.005)
      ctx.beginPath()
      ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      return
    }
    drawTarget(view, t, { pulse: p, reducedMotion: s.reducedMotion, highContrast: s.highContrast })
  })
}

const PALETTE_ORDER = ['blue', 'green', 'orange', 'purple', 'teal', 'pink']
const PALETTE_FOR = (i) => PALETTE_ORDER[i % PALETTE_ORDER.length]

function revealSprite(item, kind) {
  if (item.sprite) return item.sprite
  if (kind === 'shape' && item.shape) return { kind: 'shape', value: item.shape }
  if (item.emoji) return { kind: 'emoji', value: item.emoji }
  if (item.text != null) return { kind: 'text', value: item.text }
  if (item.quantity != null) return { kind: 'dots', value: item.quantity }
  return { kind: 'text', value: item.label }
}
