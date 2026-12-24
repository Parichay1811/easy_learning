/**
 * The AR game shell.
 *
 * Owns the camera, the tracker, the canvas, the game clock and the HUD, and
 * hosts exactly one game module (see engines/base.js for the contract).
 *
 * Layout rule for the whole AR section: this component is `position: fixed;
 * inset: 0` and everything inside is absolutely positioned over the camera
 * view. Nothing scrolls, on any device, ever — a child reaching at a screen
 * must not be able to shift the play area under their own hand.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  FaArrowLeft, FaPause, FaPlay, FaRedo, FaCog, FaCamera, FaTimes,
  FaStar, FaRegStar, FaChartLine, FaLightbulb, FaForward,
  FaChevronDown, FaChevronUp, FaUnlock, FaTrophy, FaGamepad, FaCheck,
  FaLockOpen, FaThumbsUp, FaCalendarAlt,
} from 'react-icons/fa'
import { GiPartyPopper } from 'react-icons/gi'
import { ARTracker } from './tracker'
import { GameClock } from './clock'
import { makeView, clear, Particles, drawBanner, scrim, vignette } from './draw'
import { getSettings, onSettingsChange } from './settings'
import { startSession, starsFor, xpFor } from './telemetry'
import { unlockAudio, sfx, haptic, cueFinish } from './feedback'
import { unlockSpeech, speak, cancelSpeech } from './tts'
import { scaledReachBox } from './profile'
import { makeRng } from './geometry'
import { nextTargetFor, promptHelp } from './adaptive'
import {
  beginRound, resolveLevel, recordRound, tileProgress, hasJourney,
  LEVEL_META, LEVELS,
} from './journey'
import { GAMES } from '../catalog/games'
import { tGame, tLifeSkill, tDomain } from './arText'
import { LIFE_SKILL_LABELS, DOMAIN_LABELS as GROUP_DOMAIN_LABELS } from '../catalog/groups'
import LevelPips from './LevelPips'
import SettingsSheet from './SettingsSheet'
import LanguageSwitcher from '../../components/LanguageSwitcher/LanguageSwitcher'
import styles from './ARStage.module.css'

// `pointsFor` (journey.js) deliberately keeps its rows JSON-safe — that object
// is written verbatim into the uploaded session as `pointsBreakdown`, and a
// react-icons component is a function that JSON.stringify would silently drop.
// So the icon lives here, keyed by the row, rather than in the data.
const POINTS_ROW_ICONS = {
  played: FaGamepad,
  quality: FaCheck,
  best: GiPartyPopper,
  clear: FaLockOpen,
  again: FaThumbsUp,
  today: FaCalendarAlt,
}

const CAMERA_HELP_KEYS = {
  CAMERA_DENIED: 'cameraDenied',
  CAMERA_MISSING: 'cameraMissing',
  CAMERA_BUSY: 'cameraBusy',
  CAMERA_UNSUPPORTED: 'cameraUnsupported',
  MODEL_FAILED: 'modelFailed',
}

const CAMERA_HELP_FALLBACK = {
  CAMERA_DENIED: {
    title: 'Camera is blocked',
    body: 'These games need the camera so you can see yourself and reach for things. Allow camera access in your browser, then press Try again.',
  },
  CAMERA_MISSING: {
    title: 'No camera found',
    body: 'We could not find a camera on this device. Plug one in, or open the games on a phone or tablet.',
  },
  CAMERA_BUSY: {
    title: 'The camera is busy',
    body: 'Another app or browser tab is using the camera. Close it, then press Try again.',
  },
  CAMERA_UNSUPPORTED: {
    title: 'This browser cannot do camera games',
    body: 'Open the games in Chrome, Edge or Safari over https. On a phone, use the built-in browser.',
  },
  MODEL_FAILED: {
    title: 'Could not start hand tracking',
    body: 'The tracking model failed to load. Check your connection and press Try again.',
  },
}

function cameraHelpFor(t, code) {
  const key = CAMERA_HELP_KEYS[code] || CAMERA_HELP_KEYS.MODEL_FAILED
  const fallback = CAMERA_HELP_FALLBACK[code] || CAMERA_HELP_FALLBACK.MODEL_FAILED
  return {
    title: t(`ar.stage.cameraHelp.${key}.title`, fallback.title),
    body: t(`ar.stage.cameraHelp.${key}.body`, fallback.body),
  }
}

// `demo`: the "Play now" round without an account (client/src/play): the round is
// not kept for upload and there is no Progress button. `exitLabel` names the way out.
// `onRoundEnd`: told when a game completes (today's adventure marks its stop done).
export default function ARStage({ game, onExit, onNext, onRoundEnd, level: requestedLevel = null, demo = false, exitLabel = null }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const wrapRef = useRef(null)
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const topBarRef = useRef(null)
  const promptBarRef = useRef(null)
  const safeTopRef = useRef(0)

  const [phase, setPhase] = useState('intro') // intro|starting|countdown|playing|paused|results|error
  const [trackerStatus, setTrackerStatus] = useState('idle')
  const [trackerError, setTrackerError] = useState(null)
  const [settings, setSettings] = useState(getSettings())
  const [showSettings, setShowSettings] = useState(false)
  const [prompt, setPrompt] = useState({ main: '', sub: '', chip: null })
  const [hud, setHud] = useState({ trial: 0, total: 0, score: 0, streak: 0, promptStage: 'A', step: null })
  const [result, setResult] = useState(null)
  const [liveMetrics, setLiveMetrics] = useState(null)

  // ── the journey level of this round ────────────────────────────────────────
  // A round's level has to be settled *before* the module is built, because
  // `difficultySnapshot()` resolves difficulty during construction. The pending
  // value therefore lives in a ref that `startGame`/`doRestart` read, and the
  // resolved value goes into state for display.
  const journeyOn = hasJourney(game)
  const pinned = settings.difficultyMode === 'fixed'
  // `pinned` is a real dependency — a fixed difficulty overrides the requested
  // level — but the linter cannot see it inside resolveLevel's own settings read.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initialLevel = useMemo(() => resolveLevel(game, requestedLevel), [game, requestedLevel, pinned])
  const pendingLevelRef = useRef(initialLevel)
  const [level, setLevel] = useState(initialLevel)
  const [progress, setProgress] = useState(() => (journeyOn ? tileProgress(game) : null))
  // JSX tag names can be a dotted member expression but not a computed one
  // (`LEVEL_META[level - 1].icon` isn't valid as `<.../>`), so the lookup is
  // done here and the result rendered as `<LevelIcon />`.
  const LevelIcon = LEVEL_META[level - 1].icon

  const trackerRef = useRef(null)
  const clockRef = useRef(null)
  const moduleRef = useRef(null)
  const recorderRef = useRef(null)
  const particlesRef = useRef(null)
  const viewRef = useRef(null)
  const bannerRef = useRef(null) // { text, until, color }
  const hudBufferRef = useRef({})
  const hudFlushedAt = useRef(0)
  const promptBufferRef = useRef(null)
  const phaseRef = useRef('intro')
  const finishedRef = useRef(false)
  const lastRealTs = useRef(0)

  // The frame loop runs outside React and needs the current phase, so it reads
  // it from a ref rather than a closed-over value. Synced in an effect, not
  // during render.
  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  useEffect(() => onSettingsChange(setSettings), [])

  // ── no-scroll lock ─────────────────────────────────────────────────────────
  useEffect(() => {
    const prev = {
      overflow: document.body.style.overflow,
      position: document.body.style.position,
      touch: document.body.style.touchAction,
    }
    document.body.style.overflow = 'hidden'
    document.body.style.touchAction = 'none'
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev.overflow
      document.body.style.position = prev.position
      document.body.style.touchAction = prev.touch
      document.documentElement.style.overflow = ''
    }
  }, [])

  // ── canvas sizing: the stage IS the camera picture ─────────────────────────
  //
  // The video is `object-fit: contain`, so the whole camera frame is always
  // visible and letterboxed rather than centre-cropped to fill the screen. That
  // matters more here than it would in most apps: cropping to a phone's portrait
  // shape threw away about two thirds of the horizontal field of view, so a
  // child reaching sideways left the picture while still being tracked, and the
  // reach calibration measured an envelope that was an artefact of the crop.
  //
  // The canvas is then sized and positioned to exactly the letterboxed picture,
  // which is what makes the rest of the system fall out for free: "stage space"
  // becomes the camera frame, every game's 0..1 layout lands where the child can
  // actually be seen, and `aspectDist` gets the true camera aspect. The bars
  // above and below are ordinary page background with the HUD over them.
  // ── how far the HUD reaches down over the picture ──────────────────────────
  //
  // The top bar and the instruction bar are HTML laid over the canvas. Where the
  // picture is letterboxed (a phone held upright) they sit in the bar above it;
  // where it fills the screen height (a laptop, a phone on its side) they sit on
  // top of it — and anything a game draws near the top of the canvas is then
  // underneath them. That is how the red lamp of the traffic light came to be
  // hidden behind the instruction.
  //
  // `view.safeTop` is that reach, in canvas pixels, for a game to draw below. It
  // only ever grows between layouts: an instruction that wraps to a second line
  // must not make the thing below it jump up and down with every prompt.
  const measureSafeTop = useCallback(() => {
    const view = viewRef.current
    const canvas = canvasRef.current
    if (!view || !canvas) return
    const top = canvas.getBoundingClientRect().top
    let bottom = top
    for (const el of [topBarRef.current, promptBarRef.current]) {
      if (el) bottom = Math.max(bottom, el.getBoundingClientRect().bottom)
    }
    safeTopRef.current = Math.max(safeTopRef.current, Math.round(bottom - top))
    view.safeTop = safeTopRef.current
  }, [])

  const layoutCanvas = useCallback(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const rect = wrap.getBoundingClientRect()
    const video = videoRef.current
    const vw = video?.videoWidth || 0
    const vh = video?.videoHeight || 0

    // Before the camera reports its size there is nothing to letterbox against,
    // so the canvas covers the wrap and the intro/countdown still draw.
    const fit = vw && vh ? Math.min(rect.width / vw, rect.height / vh) : 0
    const w = Math.max(1, Math.round(fit ? vw * fit : rect.width))
    const h = Math.max(1, Math.round(fit ? vh * fit : rect.height))
    const left = Math.round((rect.width - w) / 2)
    const top = Math.round((rect.height - h) / 2)

    const dpr = Math.min(window.devicePixelRatio || 1, 2) // 2 is plenty; 3 halves fps
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    canvas.style.width = `${w}px`
    canvas.style.height = `${h}px`
    canvas.style.left = `${left}px`
    canvas.style.top = `${top}px`
    const ctx = canvas.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    viewRef.current = makeView(ctx, w, h, dpr)
    safeTopRef.current = 0
    measureSafeTop()
    trackerRef.current?.setStageSize(w, h)
  }, [measureSafeTop])

  useLayoutEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    layoutCanvas()
    const ro = new ResizeObserver(layoutCanvas)
    ro.observe(wrap)
    window.addEventListener('orientationchange', layoutCanvas)
    return () => {
      ro.disconnect()
      window.removeEventListener('orientationchange', layoutCanvas)
    }
  }, [layoutCanvas])

  // ── round lifecycle ────────────────────────────────────────────────────────
  // Declared before `makeApi` because the api's `finish()` closes over it.
  const endRound = useCallback(
    async (extra = {}) => {
      if (finishedRef.current) return
      finishedRef.current = true
      const clock = clockRef.current
      clock?.pause()
      clock?.cancelAll()
      cancelSpeech()

      const recorder = recorderRef.current
      if (!recorder) return
      recorder.setPipeline(trackerRef.current?.latencyReport() || null)

      // Stars, the level verdict and points are all computed from the summary,
      // and the upload fires inside end() — so they are settled *first* and
      // handed in, rather than stamped onto the session afterwards where the
      // stored and uploaded copies would disagree.
      const summary = recorder.summaryNow()
      const finalStars = starsFor(summary)
      const journeyResult = recordRound(game, summary, finalStars, { allGames: GAMES })
      const xp = journeyResult.points?.total ?? xpFor(summary, finalStars)

      const session = await recorder.end({
        outcome: extra.outcome || 'completed',
        stars: finalStars,
        xp,
        level: journeyResult.journey ? journeyResult.level : null,
        journey: journeyResult,
      })

      const s = getSettings()
      if (!s.reducedMotion) {
        particlesRef.current?.confetti()
        // A level that opened deserves more than the ordinary round confetti.
        if (journeyResult.unlockedLevel) particlesRef.current?.confetti()
      }
      cueFinish()
      if (journeyResult.unlockedLevel) {
        sfx.levelUp()
        haptic('levelUp')
      }
      if (journeyResult.newBadges?.length) haptic('badge')
      setProgress(journeyOn ? tileProgress(game) : null)
      setResult({ session, stars: finalStars, xp, extra, journey: journeyResult, next: nextTargetFor(game) })
      setPhase('results')
      // A finished game (not one that stopped on an error): e.g. a stop of today's adventure.
      if ((extra.outcome || 'completed') === 'completed') onRoundEnd?.()
    },
    [game, journeyOn, onRoundEnd]
  )

  // ── the api handed to the game module ──────────────────────────────────────
  const makeApi = useCallback(
    (recorder, clock, particles) => ({
      game,
      clock,
      recorder,
      particles,
      rng: makeRng(Math.floor(Date.now() % 100000) + 7),
      settings: () => getSettings(),
      pipelineLatency: () => trackerRef.current?.frame.latencyMs ?? 0,
      tracker: () => trackerRef.current,
      reachBox: (eccentricity = 1) => scaledReachBox(eccentricity),

      /** Sets the on-screen prompt and speaks it, honouring the channel setting. */
      say(text, opts = {}) {
        promptBufferRef.current = {
          main: opts.main ?? text,
          sub: opts.sub ?? '',
          chip: opts.chip ?? null,
        }
        const s = getSettings()
        if (s.instruction !== 'visual' && !opts.silent) return speak(opts.speak ?? text, opts)
        return Promise.resolve(false)
      },
      setPrompt(p) {
        promptBufferRef.current = { main: p.main ?? '', sub: p.sub ?? '', chip: p.chip ?? null }
      },
      setHud(patch) {
        hudBufferRef.current = { ...hudBufferRef.current, ...patch }
      },
      /** Big centred word: "GO!", "FREEZE", "3". */
      banner(text, ms = 700, color) {
        bannerRef.current = { text, until: clock.now() + ms, color, from: clock.now(), ms }
      },
      sfx,
      haptic,
      speak,
      finish(summaryExtra = {}) {
        void endRound(summaryExtra)
      },
    }),
    [game, endRound]
  )

  // ── the single render/update loop ──────────────────────────────────────────
  // Declared before `startGame`, which subscribes the tracker to it.
  const onTrackerFrame = useCallback((frame) => {
    const view = viewRef.current
    if (!view) return

    const realNow = frame.t
    const realDt = lastRealTs.current ? (realNow - lastRealTs.current) / 1000 : 1 / 60
    lastRealTs.current = realNow

    const clock = clockRef.current
    const module = moduleRef.current
    const particles = particlesRef.current
    const phaseNow = phaseRef.current
    const playing = phaseNow === 'playing'

    // Game time only advances while playing — this is what makes pause correct.
    const dt = playing && clock ? clock.advance(realDt) : 0
    const now = clock ? clock.now() : 0

    if (playing && module) {
      const f = { frame, dt, now, view, stageW: view.w, stageH: view.h, playing }
      try {
        module.update?.(f)
      } catch (err) {
        console.error('[ar] game update threw', err)
      }
      particles?.step(dt)
    } else if (phaseNow === 'results') {
      particles?.step(realDt)
    }

    // ── draw ──
    clear(view)
    const s = getSettings()
    if (s.visualClutter !== 'minimal') scrim(view, s.highContrast ? 0.34 : 0.2)
    if (!s.reducedMotion && s.visualClutter !== 'minimal') vignette(view, 0.34)

    if (module) {
      const f = { frame, dt, now, view, stageW: view.w, stageH: view.h, playing }
      try {
        module.render?.(f)
      } catch (err) {
        console.error('[ar] game render threw', err)
      }
    }
    particles?.draw(view)

    const banner = bannerRef.current
    if (banner) {
      const alive = banner.until === Infinity || now <= banner.until
      if (alive) {
        const age = banner.until === Infinity ? 0 : (now - banner.from) / banner.ms
        drawBanner(view, banner.text, {
          alpha: banner.until === Infinity ? 1 : Math.max(0, 1 - age * 0.6),
          color: banner.color,
          size: 0.2,
        })
      } else {
        bannerRef.current = null
      }
    }

    // ── flush buffered HUD/prompt to React at ~8 Hz ──
    // The loop runs at 60 fps; re-rendering the HUD that often would cost more
    // than the games do.
    if (realNow - hudFlushedAt.current > 120) {
      hudFlushedAt.current = realNow
      if (Object.keys(hudBufferRef.current).length) {
        const patch = hudBufferRef.current
        hudBufferRef.current = {}
        setHud((h) => ({ ...h, ...patch }))
      }
      if (promptBufferRef.current) {
        const p = promptBufferRef.current
        promptBufferRef.current = null
        setPrompt(p)
      }
      // Reads the bar as it was laid out for the previous prompt, which is the
      // one on screen; the new one is measured on the next flush.
      measureSafeTop()
      if (getSettings().showMetrics) {
        setLiveMetrics({
          fps: frame.fps,
          detectMs: Math.round(frame.detectMs * 10) / 10,
          latencyMs: frame.latencyMs,
          hands: frame.hands.length,
          body: frame.bodyPresent,
        })
      }
    }
  }, [measureSafeTop])

  const beginPlay = useCallback(() => {
    const clock = clockRef.current
    const module = moduleRef.current
    if (!clock || !module) return
    clock.reset()
    clock.start()
    finishedRef.current = false
    setPhase('playing')
    module.mount?.(module._api)
  }, [])

  const startGame = useCallback(async () => {
    // One user gesture unlocks audio + speech for the whole session.
    unlockAudio()
    unlockSpeech()
    setPhase('starting')

    const clock = new GameClock()
    const particles = new Particles(260)
    clockRef.current = clock
    particlesRef.current = particles

    // Settle the level BEFORE the module exists: a module resolves its
    // difficulty while it is being constructed.
    const opened = beginRound(game, pendingLevelRef.current)
    pendingLevelRef.current = opened.level
    setLevel(opened.level)

    const module = game.create(game)
    const diff = module.difficultySnapshot?.() || null
    const recorder = startSession({
      gameId: game.id,
      engine: game.engine,
      title: game.title,
      domains: game.domains,
      lifeSkill: game.lifeSkill,
      group: game.group,
      difficulty: diff,
      level: opened.journey ? opened.level : null,
      promptStage: nextTargetFor(game)?.promptStage || 'A',
      localOnly: demo,
    })
    recorderRef.current = recorder
    const api = makeApi(recorder, clock, particles)
    module._api = api
    moduleRef.current = module

    const tracker = new ARTracker({
      tracking: module.requires || 'hand',
      mirror: true,
      handSwap: getSettings().handSwap,
      maxHands: module.maxHands ?? 2,
    })
    trackerRef.current = tracker
    const off = tracker.onStatus((status, err) => {
      setTrackerStatus(status)
      setTrackerError(err)
      if (status === 'error') setPhase('error')
    })

    const view = viewRef.current
    if (view) tracker.setStageSize(view.w, view.h)

    tracker.onFrame(onTrackerFrame)
    await tracker.start(videoRef.current)
    if (tracker.status === 'error') return off

    // Short countdown so the child can get their hands into frame.
    setPhase('countdown')
    let n = 3
    // A game that judges the whole body cannot see a child who has stepped up
    // close to show a hand, so those engines say so (`needsBody`).
    const wholeBody = Boolean(module.needsBody)
    setPrompt({
      main: t('ar.stage.getReady', 'Get ready!'),
      sub: wholeBody
        ? module.needsBody === 'upper'
          ? t('ar.stage.showMeHeadAndArms', 'Sit or stand so I can see your head and your arms')
          : t('ar.stage.showMeAllOfYou', 'Stand back so I can see all of you')
        : t('ar.stage.showMeYourHand', 'Show me your hand'),
      chip: null,
    })
    const tick = () => {
      bannerRef.current = { text: String(n), until: Infinity, from: 0, ms: 500 }
      sfx.countdown(n)
      haptic('tick')
      n--
      if (n >= 1) {
        window.setTimeout(tick, 750)
      } else {
        window.setTimeout(() => {
          bannerRef.current = null
          beginPlay()
        }, 750)
      }
    }
    tick()
    return off
  }, [game, makeApi, beginPlay, demo]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── pause / resume / restart ───────────────────────────────────────────────
  const doPause = useCallback(() => {
    if (phaseRef.current !== 'playing') return
    clockRef.current?.pause()
    recorderRef.current?.pauseStart()
    moduleRef.current?.onPause?.()
    cancelSpeech()
    haptic('tap')
    setPhase('paused')
  }, [])

  const doResume = useCallback(() => {
    if (phaseRef.current !== 'paused') return
    clockRef.current?.start()
    recorderRef.current?.pauseEnd()
    moduleRef.current?.onResume?.()
    haptic('tap')
    setPhase('playing')
  }, [])

  const doRestart = useCallback(async () => {
    // Close the current round honestly (marked aborted) before opening a new one.
    const clock = clockRef.current
    clock?.pause()
    clock?.cancelAll()
    cancelSpeech()
    moduleRef.current?.unmount?.()
    if (recorderRef.current && !finishedRef.current) {
      finishedRef.current = true
      recorderRef.current.setPipeline(trackerRef.current?.latencyReport() || null)
      await recorderRef.current.end({ outcome: 'restarted' })
    }

    const newClock = new GameClock()
    clockRef.current = newClock
    particlesRef.current?.clear()

    const opened = beginRound(game, pendingLevelRef.current)
    pendingLevelRef.current = opened.level
    setLevel(opened.level)

    const module = game.create(game)
    const recorder = startSession({
      gameId: game.id,
      engine: game.engine,
      title: game.title,
      domains: game.domains,
      lifeSkill: game.lifeSkill,
      group: game.group,
      difficulty: module.difficultySnapshot?.() || null,
      level: opened.journey ? opened.level : null,
      promptStage: nextTargetFor(game)?.promptStage || 'A',
      localOnly: demo,
    })
    recorderRef.current = recorder
    module._api = makeApi(recorder, newClock, particlesRef.current)
    moduleRef.current = module
    setResult(null)
    setHud({ trial: 0, total: 0, score: 0, streak: 0, promptStage: 'A', step: null })
    bannerRef.current = null
    beginPlay()
  }, [game, makeApi, beginPlay, demo])

  /** Replays or advances to a specific level. Used by the pips and by results. */
  const playLevel = useCallback(
    (n) => {
      pendingLevelRef.current = resolveLevel(game, n)
      void doRestart()
    },
    [game, doRestart]
  )

  const exit = useCallback(() => {
    const clock = clockRef.current
    clock?.pause()
    clock?.cancelAll()
    cancelSpeech()
    moduleRef.current?.unmount?.()
    if (recorderRef.current && !finishedRef.current) {
      finishedRef.current = true
      recorderRef.current.setPipeline(trackerRef.current?.latencyReport() || null)
      void recorderRef.current.end({ outcome: 'abandoned' })
    }
    trackerRef.current?.stop()
    onExit ? onExit() : navigate('/games')
  }, [navigate, onExit])

  // Auto-pause when the tab is hidden: a child who walks away should not be
  // timed out, and the camera should stop.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) doPause()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [doPause])

  // Keyboard shortcuts for the adult supervising the session: space pauses,
  // escape backs out, R restarts. Faster than aiming at a button while a child
  // is mid-reach.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault()
        if (phaseRef.current === 'playing') doPause()
        else if (phaseRef.current === 'paused') doResume()
      } else if (e.key === 'Escape') {
        if (phaseRef.current === 'playing') doPause()
        else exit()
      } else if (e.key === 'r' || e.key === 'R') {
        if (phaseRef.current === 'paused' || phaseRef.current === 'results') void doRestart()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [doPause, doResume, doRestart, exit])

  // Full teardown on unmount — the camera light must go out.
  useEffect(
    () => () => {
      clockRef.current?.cancelAll()
      cancelSpeech()
      moduleRef.current?.unmount?.()
      trackerRef.current?.stop()
    },
    []
  )

  const title = tGame(game.id, 'title', game.title)
  const how = tGame(game.id, 'how', game.how)
  const lifeSkillLabel = game.lifeSkill ? tLifeSkill(game.lifeSkill, LIFE_SKILL_LABELS[game.lifeSkill]) : null
  // `i18n.language` is a deliberate cache-buster, not a real dependency the
  // linter can see used inside the callback (tDomain reads the i18n singleton
  // directly) — it has to recompute the translated labels on a language switch.
  const domainLabels = useMemo(
    () => (game.domains || []).map((d) => tDomain(d, GROUP_DOMAIN_LABELS[d] || d)),
    [game.domains, i18n.language] // eslint-disable-line react-hooks/exhaustive-deps
  )

  return (
    <div className={styles.stage} ref={wrapRef} data-phase={phase}>
      {/* The child sees themselves: mirrored camera, full-bleed, behind everything. */}
      <video
        ref={videoRef}
        className={styles.video}
        playsInline
        muted
        autoPlay
        // The camera's own size is not known until it reports it, and it is what
        // the whole stage is laid out against — so the canvas is re-fitted the
        // moment it arrives, and again if the track ever changes resolution.
        onLoadedMetadata={layoutCanvas}
        onResize={layoutCanvas}
        style={{
          transform: settings.mirrorView ? 'scaleX(-1)' : 'none',
          opacity: phase === 'intro' || phase === 'error' ? 0.25 : 1,
        }}
      />
      <canvas ref={canvasRef} className={styles.canvas} />

      {/* ── top bar ── */}
      {phase !== 'intro' && phase !== 'error' && (
        <div className={styles.topBar} ref={topBarRef}>
          <button className={styles.iconBtn} onClick={exit} aria-label={t('ar.stage.backAriaLabel', 'Back to games')}>
            <FaArrowLeft />
          </button>

          <div className={styles.topCentre}>
            <span className={styles.gameName}>
              {title}
              {journeyOn && (
                <span className={styles.levelTag} title={t('ar.stage.levelOfShort', 'Level {{level}} of {{total}}', { level, total: LEVELS })}>
                  <LevelIcon /> {t('ar.stage.levelTag', 'L{{level}}', { level })}
                </span>
              )}
            </span>
            {hud.total > 0 && (
              <span className={styles.counter}>
                {Math.min(hud.trial, hud.total)}/{hud.total}
              </span>
            )}
          </div>

          <div className={styles.topRight}>
            {hud.streak > 1 && <span className={styles.streak}>🔥 {hud.streak}</span>}
            <span className={styles.promptChip} title={promptHelp(hud.promptStage)}>
              {hud.promptStage}
            </span>
            <LanguageSwitcher />
            <button
              className={styles.iconBtn}
              onClick={() => setShowSettings(true)}
              aria-label={t('ar.stage.settingsAriaLabel', 'Settings')}
            >
              <FaCog />
            </button>
            <button
              className={styles.iconBtn}
              onClick={phase === 'playing' ? doPause : doResume}
              aria-label={phase === 'playing' ? t('ar.stage.pauseAriaLabel', 'Pause') : t('ar.stage.playAriaLabel', 'Play')}
              disabled={phase !== 'playing' && phase !== 'paused'}
            >
              {phase === 'playing' ? <FaPause /> : <FaPlay />}
            </button>
          </div>
        </div>
      )}

      {/* ── instruction banner ── */}
      {(phase === 'playing' || phase === 'countdown') && prompt.main && settings.captions && (
        <div className={styles.promptBar} ref={promptBarRef}>
          <span className={styles.promptMain}>{prompt.main}</span>
          {prompt.sub && <span className={styles.promptSub}>{prompt.sub}</span>}
        </div>
      )}

      {hud.step && phase === 'playing' && (
        <div className={styles.stepToast} key={`${hud.step.label}-${hud.step.direction}`}>
          {hud.step.direction === 'up' ? '⬆' : '⬇'} {hud.step.text}
        </div>
      )}

      {liveMetrics && phase === 'playing' && (
        <div className={styles.metrics}>
          <span>{liveMetrics.fps} fps</span>
          <span>{liveMetrics.detectMs} ms det</span>
          <span>~{liveMetrics.latencyMs} ms lag</span>
          <span>
            {liveMetrics.hands === 1
              ? t('ar.stage.handsCountSingular', '{{count}} hand', { count: liveMetrics.hands })
              : t('ar.stage.handsCountPlural', '{{count}} hands', { count: liveMetrics.hands })}
          </span>
          {liveMetrics.body && <span>{t('ar.stage.bodyOk', 'body ✓')}</span>}
        </div>
      )}

      {/* ── intro ── */}
      {phase === 'intro' && (
        <div className={styles.sheet}>
          <div className={styles.introCard}>
            <button className={styles.sheetClose} onClick={exit} aria-label={t('ar.common.back', 'Back')}>
              <FaTimes />
            </button>
            <div className={styles.introIcon}><game.icon /></div>
            <h1 className={styles.introTitle}>{title}</h1>
            <p className={styles.introHow}>{how}</p>
            {game.howTo?.length > 0 && (
              <ol className={styles.introSteps} aria-label={t('ar.stage.howToPlay', 'How to play')}>
                {game.howTo.map((step, i) => (
                  <li key={step.text}>
                    <span className={styles.introStepIcon} aria-hidden>{step.icon}</span>
                    {tGame(game.id, `howTo${i + 1}`, step.text)}
                  </li>
                ))}
              </ol>
            )}

            {journeyOn && progress && (
              <div className={styles.introLevels}>
                {/* The pips are the level picker: one screen, big targets, no
                    submenu. When an adult has pinned the difficulty they stop
                    being a choice, because picking one would change nothing. */}
                <LevelPips
                  pips={progress.pips.map((p) => ({
                    ...p,
                    current: p.n === level,
                    unlocked: pinned ? p.n <= level : p.unlocked,
                  }))}
                  size="lg"
                  onPick={
                    pinned
                      ? null
                      : (n) => {
                          pendingLevelRef.current = n
                          setLevel(resolveLevel(game, n))
                          haptic('tap')
                        }
                  }
                />
              </div>
            )}

            <div className={styles.tagRow}>
              {domainLabels.slice(0, 4).map((d) => (
                <span key={d} className={styles.tag}>
                  {d}
                </span>
              ))}
              {lifeSkillLabel && (
                <span className={`${styles.tag} ${styles.tagLife}`}>{lifeSkillLabel}</span>
              )}
            </div>

            <button className={styles.playBtn} onClick={startGame}>
              <FaCamera /> {t('ar.stage.start', 'Start — turn on camera')}
            </button>
            <p className={styles.privacyNote}>
              {t('ar.stage.privacyNote', 'The camera runs only on this device. No video is recorded, saved or sent anywhere.')}
            </p>
            <button className={styles.linkBtn} onClick={() => setShowSettings(true)}>
              <FaCog /> {t('ar.stage.sensoryMotorSettings', 'Sensory & motor settings')}
            </button>
          </div>
        </div>
      )}

      {/* ── camera / model errors ── */}
      {phase === 'error' && (
        <div className={styles.sheet}>
          <div className={styles.introCard}>
            <div className={styles.introIcon}>📷</div>
            <h1 className={styles.introTitle}>
              {cameraHelpFor(t, trackerError).title}
            </h1>
            <p className={styles.introHow}>
              {cameraHelpFor(t, trackerError).body}
            </p>
            <button
              className={styles.playBtn}
              onClick={() => {
                trackerRef.current?.stop()
                setPhase('intro')
              }}
            >
              <FaRedo /> {t('ar.stage.tryAgain', 'Try again')}
            </button>
            <button className={styles.linkBtn} onClick={exit}>
              {t('ar.stage.backToGames', 'Back to games')}
            </button>
          </div>
        </div>
      )}

      {/* ── camera warming up ── */}
      {phase === 'starting' && (
        <div className={styles.sheet}>
          <div className={styles.loadingCard}>
            <div className={styles.spinner} />
            <p>
              {trackerStatus === 'starting'
                ? t('ar.stage.turningOnCamera', 'Turning on the camera and loading hand tracking…')
                : t('ar.stage.gettingReady', 'Getting ready…')}
            </p>
          </div>
        </div>
      )}

      {/* ── paused ── */}
      {phase === 'paused' && (
        <div className={styles.sheet}>
          <div className={styles.pauseCard}>
            <h2>{t('ar.stage.paused', 'Paused')}</h2>
            <p className={styles.pauseSub}>{t('ar.stage.pausedSub', 'Take all the time you need.')}</p>
            <div className={styles.pauseBtns}>
              <button className={styles.playBtn} onClick={doResume}>
                <FaPlay /> {t('ar.stage.keepPlaying', 'Keep playing')}
              </button>
              <button className={styles.ghostBtn} onClick={doRestart}>
                <FaRedo /> {t('ar.stage.startAgain', 'Start again')}
              </button>
              <button className={styles.ghostBtn} onClick={() => setShowSettings(true)}>
                <FaCog /> {t('ar.stage.settings', 'Settings')}
              </button>
              <button className={styles.ghostBtn} onClick={exit}>
                <FaArrowLeft /> {exitLabel || t('ar.stage.games', 'Games')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── results ── */}
      {phase === 'results' && result && (
        <Results
          result={result}
          progress={progress}
          pinned={pinned}
          onAgain={doRestart}
          onPlayLevel={playLevel}
          onExit={exit}
          onNext={onNext}
          exitLabel={exitLabel}
          onInsights={demo ? null : () => {
            trackerRef.current?.stop()
            navigate('/games/ar/insights')
          }}
        />
      )}

      {showSettings && (
        <SettingsSheet
          onClose={() => setShowSettings(false)}
          /* A getter, not the tracker itself: reading a ref during render is
             exactly the kind of thing that goes stale. */
          getTracker={() => trackerRef.current}
          inGame={phase === 'playing' || phase === 'paused'}
        />
      )}
    </div>
  )
}

/**
 * The results screen.
 *
 * Two audiences, deliberately layered. The child sees stars, the points they
 * earned and *why* they earned them, and where they now are on the path — the
 * things that make another go worth having. The adult can open the clinical
 * numbers underneath. Neither ever sees a single mixed score as the headline,
 * and nothing on this screen rewards being fast.
 */
function Results({ result, progress, pinned, onAgain, onPlayLevel, onExit, onNext, onInsights, exitLabel }) {
  const { t } = useTranslation()
  const [showDetail, setShowDetail] = useState(false)
  const s = result.session.summary || {}
  const j = result.journey
  const pts = j?.points

  const headline = j?.unlockedLevel
    ? t('ar.stage.headline.levelCleared', 'Level {{n}} cleared!', { n: j.level })
    : j?.cleared
      ? t('ar.stage.headline.passedAgain', 'Passed again!')
      : result.stars === 3
        ? t('ar.stage.headline.brilliant', 'Brilliant!')
        : result.stars === 2
          ? t('ar.stage.headline.greatWork', 'Great work!')
          : t('ar.stage.headline.goodTry', 'Good try!')

  const rows = [
    { label: t('ar.stage.rows.gotIdea.label', 'Got the idea'), value: fmtPct(s.comprehensionPct), hint: t('ar.stage.rows.gotIdea.hint', 'correct + right answer reached imprecisely') },
    { label: t('ar.stage.rows.onTheirOwn.label', 'On their own'), value: fmtPct(s.independentPct), hint: t('ar.stage.rows.onTheirOwn.hint', 'correct with no prompt') },
    { label: t('ar.stage.rows.thinkingTime.label', 'Thinking time'), value: fmtMs(s.medianLatencyMs), hint: t('ar.stage.rows.thinkingTime.hint', 'prompt → started moving') },
    { label: t('ar.stage.rows.movingTime.label', 'Moving time'), value: fmtMs(s.medianMovementMs), hint: t('ar.stage.rows.movingTime.hint', 'started moving → touched') },
  ]
  if (s.pathEfficiency != null) {
    rows.push({
      label: t('ar.stage.rows.reachDirectness.label', 'Reach directness'),
      value: `${Math.round(s.pathEfficiency * 100)}%`,
      hint: t('ar.stage.rows.reachDirectness.hint', '100% = straight to the target'),
    })
  }
  if (s.inhibitionPct != null) {
    rows.push({
      label: t('ar.stage.rows.stoppedWhenTold.label', 'Stopped when told'),
      value: fmtPct(s.inhibitionPct),
      hint: t('ar.stage.rows.stoppedWhenTold.hint', 'no-go trials withheld'),
    })
  }
  if (s.timingVariabilityMs != null) {
    rows.push({
      label: t('ar.stage.rows.timingSteadiness.label', 'Timing steadiness'),
      value: `±${Math.round(s.timingVariabilityMs)} ms`,
      hint: t('ar.stage.rows.timingSteadiness.hint', 'lower = more consistent'),
    })
  }

  return (
    <div className={styles.sheet}>
      <div className={`${styles.resultCard} ${j?.unlockedLevel ? styles.resultWin : ''}`}>
        <div className={styles.starRow}>
          {[1, 2, 3].map((i) =>
            i <= result.stars ? (
              <FaStar key={i} className={styles.starOn} style={{ animationDelay: `${i * 0.12}s` }} />
            ) : (
              <FaRegStar key={i} className={styles.starOff} />
            )
          )}
        </div>
        <h2 className={styles.resultTitle}>{headline}</h2>

        {/* ── points: the number, then why ── */}
        {pts && (
          <div className={styles.pointsBlock}>
            <div className={styles.pointsTotal}>
              <span className={styles.pointsPlus}>+{pts.total}</span>
              <span className={styles.pointsWord}>{t('ar.stage.pointsWord', 'points')}</span>
            </div>
            <ul className={styles.pointsRows}>
              {pts.rows.map((r) => {
                const RowIcon = r.key === 'level' ? LEVEL_META[r.level - 1].icon : POINTS_ROW_ICONS[r.key]
                return (
                  <li key={r.key} className={r.key === 'best' ? styles.pointsBest : undefined}>
                    <span className={styles.pointsIcon} aria-hidden>
                      <RowIcon />
                    </span>
                    <span className={styles.pointsLabel}>{r.label}</span>
                    <span className={styles.pointsVal}>+{r.points}</span>
                  </li>
                )
              })}
            </ul>
            <p className={styles.pointsTally}>
              {t('ar.stage.pointsTally', '{{total}} points in all', { total: j.totalPoints })} · <j.rank.icon /> {j.rank.name}
            </p>
          </div>
        )}

        {/* ── where this leaves them on the path ── */}
        {j?.journey && progress && (
          <div className={styles.resultPath}>
            <LevelPips
              /* With the difficulty pinned by an adult, the child's own unlock
                 does not describe the round that was just played, and showing
                 the played level as "locked" would be nonsense. */
              pips={progress.pips.map((p) => ({
                ...p,
                current: p.n === (j.nextLevel ?? j.level),
                unlocked: pinned ? p.n <= j.level : p.unlocked,
              }))}
              size="md"
              onPick={pinned ? null : onPlayLevel}
            />
            {j.unlockedLevel ? (
              <p className={styles.unlockLine}>
                <FaUnlock /> {t('ar.stage.unlockLine', 'Level {{n}} is open', { n: j.unlockedLevel })}
                {j.clearedBy === 'effort' ? t('ar.stage.unlockEffortSuffix', ' — you kept trying, so it opened') : ''}
              </p>
            ) : j.complete ? (
              <p className={styles.unlockLine}>
                <FaTrophy /> {t('ar.stage.allFiveDone', 'All five levels done — you finished this journey')}
              </p>
            ) : (
              <p className={styles.adviceLine}>{j.advice}</p>
            )}
          </div>
        )}

        {j?.newBadges?.length ? (
          <div className={styles.badgeRow}>
            {j.newBadges.map((b) => (
              <span key={b.id} className={styles.badgeWon} title={b.how}>
                <span aria-hidden><b.icon /></span> {b.name}
              </span>
            ))}
          </div>
        ) : null}

        {/* ── the clinical numbers, folded away so the child sees a game ── */}
        <button
          className={styles.detailToggle}
          onClick={() => setShowDetail((v) => !v)}
          aria-expanded={showDetail}
        >
          {showDetail ? <FaChevronUp /> : <FaChevronDown />} {t('ar.stage.forGrownUps', 'For grown-ups')}
        </button>

        {showDetail && (
          <>
            <div className={styles.metricGrid}>
              {rows.slice(0, 6).map((r) => (
                <div key={r.label} className={styles.metricCell} title={r.hint}>
                  <span className={styles.metricValue}>{r.value}</span>
                  <span className={styles.metricLabel}>{r.label}</span>
                </div>
              ))}
            </div>
            {result.next && (
              <p className={styles.nextUp}>
                <FaLightbulb /> {t('ar.stage.nextUpLabel', 'Next:')} <strong>{result.next.promptName}</strong>
                {result.next.focus ? t('ar.stage.workingOnSuffix', ' · working on {{focus}}', { focus: result.next.focus.toLowerCase() }) : ''}
              </p>
            )}
          </>
        )}

        <div className={styles.resultBtns}>
          {j?.nextLevel && j.nextLevelUnlocked ? (
            <button className={styles.playBtn} onClick={() => onPlayLevel(j.nextLevel)}>
              <FaPlay /> {t('ar.stage.playLevel', 'Play level {{n}}', { n: j.nextLevel })}
            </button>
          ) : (
            <button className={styles.playBtn} onClick={onAgain}>
              <FaRedo /> {t('ar.stage.playAgain', 'Play again')}
            </button>
          )}
          {j?.nextLevel && j.nextLevelUnlocked && (
            <button className={styles.ghostBtn} onClick={onAgain}>
              <FaRedo /> {t('ar.stage.levelAgain', 'Level {{n}} again', { n: j.level })}
            </button>
          )}
          {onNext && (
            <button className={styles.ghostBtn} onClick={onNext}>
              <FaForward /> {t('ar.stage.nextGame', 'Next game')}
            </button>
          )}
          <button className={styles.ghostBtn} onClick={onExit}>
            <FaArrowLeft /> {exitLabel || t('ar.stage.games', 'Games')}
          </button>
          {onInsights && (
            <button className={styles.ghostBtn} onClick={onInsights}>
              <FaChartLine /> {t('ar.stage.progress', 'Progress')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

const fmtPct = (v) => (v == null ? '—' : `${Math.round(v)}%`)
const fmtMs = (v) => (v == null ? '—' : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`)
