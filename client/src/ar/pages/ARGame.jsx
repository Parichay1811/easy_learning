/**
 * Route wrapper: /games/ar/:gameId → the catalogue entry → ARStage.
 *
 * Keeps the stage ignorant of routing, and gives "Next game" something sensible
 * to mean (the next game in the same group, wrapping round).
 */
import { useCallback, useMemo } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { FaArrowLeft } from 'react-icons/fa'
import ARStage from '../core/ARStage'
import { adventureTag, reportStop } from '../../components/adventure/adventureApi'
import { getGame, gamesInGroup } from '../catalog/games'
import styles from './ARGame.module.css'

export default function ARGame() {
  const { t } = useTranslation()
  const { gameId } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const game = getGame(gameId)

  // `?level=3` comes from tapping a level pip on the hub tile. Out-of-range or
  // still-locked values are clamped by the journey, not here.
  const raw = Number(search.get('level'))
  const requestedLevel = Number.isFinite(raw) && raw >= 1 ? raw : null

  const nextGameId = useMemo(() => {
    if (!game) return null
    const siblings = gamesInGroup(game.group)
    const i = siblings.findIndex((g) => g.id === game.id)
    if (i < 0 || siblings.length < 2) return null
    return siblings[(i + 1) % siblings.length].id
  }, [game])

  // Stop 3 of today's adventure (?adventure=<id>.choice, LOOP-003): a finished game is
  // told to the server, and leaving goes back to the adventure on Home.
  const advKey = search.get('adventure') || ''
  const tag = useMemo(() => adventureTag(`?adventure=${encodeURIComponent(advKey)}`), [advKey])
  const onRoundEnd = useCallback(() => { if (tag) reportStop(tag, 'camera') }, [tag])
  const exit = useCallback(() => navigate(tag ? '/home' : '/games/ar'), [navigate, tag])
  const goNext = useCallback(() => {
    if (nextGameId) navigate(`/games/ar/${nextGameId}`)
    else exit()
  }, [navigate, nextGameId, exit])

  if (!game) {
    return (
      <div className={styles.missing}>
        <span className={styles.missingIcon}>🎮</span>
        <h1>{t('ar.game.notFoundTitle', 'That game is not here')}</h1>
        <p>
          {t('ar.game.notFoundBody', 'The link points at {{id}}, which is not in the catalogue.', {
            id: gameId,
          })}
        </p>
        <button onClick={exit}>
          <FaArrowLeft /> {t('ar.game.backToGames', 'Back to camera games')}
        </button>
      </div>
    )
  }

  // `key` forces a full remount when the game changes, so no tracker, clock or
  // telemetry session can ever leak from one game into the next.
  return (
    <ARStage
      key={`${game.id}:${requestedLevel ?? 'auto'}`}
      game={game}
      level={requestedLevel}
      onExit={exit}
      onNext={nextGameId && !tag ? goNext : null}
      onRoundEnd={onRoundEnd}
    />
  )
}
