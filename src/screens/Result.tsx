import { useEffect, useState } from 'react'
import type { Match } from '../types'
import { durationMs, formatDate, formatDuration, teamLabel, winner } from '../scoring'
import {
  canRenderVideo,
  canShareFiles,
  downloadBlob,
  getStoryVideo,
  renderStory,
  shareStory,
  storyFileName,
  type ShareOutcome,
} from '../share'
import { Button, Icon } from '../components/ui'

interface Props {
  match: Match
  onNew: () => void
  onHome: () => void
  sessionMode?: boolean
  onUndo?: () => void
  onEdit?: () => void
  canStartNext?: boolean
}

type VideoState = 'checking' | 'rendering' | 'ready' | 'unavailable'

export default function Result({
  match,
  onNew,
  onHome,
  sessionMode = false,
  onUndo,
  onEdit,
  canStartNext = true,
}: Props) {
  const [blob, setBlob] = useState<Blob | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const [videoState, setVideoState] = useState<VideoState>('checking')
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [videoProgress, setVideoProgress] = useState(0)

  // Image first (fast), then the animated video. Both are pre-rendered so sharing happens inside the tap gesture.
  useEffect(() => {
    let alive = true
    let imageUrl: string | null = null
    let videoObjectUrl: string | null = null
    setBlob(null)
    setUrl(null)
    setError(null)
    setVideoState('checking')
    setVideoBlob(null)
    setVideoUrl(null)
    setVideoProgress(0)
    ;(async () => {
      try {
        const image = await renderStory(match)
        if (!alive) return
        imageUrl = URL.createObjectURL(image)
        setBlob(image)
        setUrl(imageUrl)
      } catch {
        if (alive) setError('Could not build the result image.')
        return
      }
      try {
        if (!(await canRenderVideo())) {
          if (alive) setVideoState('unavailable')
          return
        }
        if (!alive) return
        setVideoState('rendering')
        const video = await getStoryVideo(match, (p) => alive && setVideoProgress(p))
        if (!alive) return
        videoObjectUrl = URL.createObjectURL(video)
        setVideoBlob(video)
        setVideoUrl(videoObjectUrl)
        setVideoState('ready')
      } catch {
        if (alive) setVideoState('unavailable')
      }
    })()
    return () => {
      alive = false
      if (imageUrl) URL.revokeObjectURL(imageUrl)
      if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl)
    }
  }, [match])

  const win = winner(match)
  const nativeShare = canShareFiles()

  // What the primary button shares: the video when it's ready, the image when video isn't possible.
  const primaryBlob =
    videoState === 'ready' ? videoBlob : videoState === 'unavailable' ? blob : null
  const rendering = videoState === 'checking' || videoState === 'rendering'

  const shareBlob = async (b: Blob | null) => {
    if (!b) return
    const outcome: ShareOutcome = await shareStory(b, match)
    if (outcome === 'downloaded') {
      const what = b.type === 'video/mp4' ? 'Video' : 'Image'
      setNote(`${what} saved. Open Instagram, add to your story and pick it from your gallery.`)
    } else if (outcome === 'shared') setNote(null)
  }

  const primaryLabel = rendering
    ? `Preparing video… ${Math.round(videoProgress * 100)}%`
    : videoState === 'ready'
      ? nativeShare
        ? 'Share to Instagram Story'
        : 'Save story video'
      : nativeShare
        ? 'Share to Instagram Story'
        : 'Save story image'

  const storyPreview = (
    <div className="story-preview">
      {videoUrl ? (
        <video
          src={videoUrl}
          poster={url ?? undefined}
          autoPlay
          muted
          loop
          playsInline
          aria-label="Match result story video"
        />
      ) : url ? (
        <img src={url} alt="Match result story" />
      ) : (
        <div className="story-skeleton">{error ?? 'Building image…'}</div>
      )}
      {videoState === 'rendering' && (
        <div
          className="story-progress"
          role="progressbar"
          aria-valuenow={Math.round(videoProgress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <i style={{ width: `${videoProgress * 100}%` }} />
        </div>
      )}
    </div>
  )

  return (
    <div className="screen result">
      <header className="topbar">
        <button
          className="icon-btn"
          onClick={onHome}
          aria-label={sessionMode ? 'Session dashboard' : 'Home'}
        >
          <Icon.Back />
        </button>
        <div className="topbar-title">Match result</div>
        <span className="topbar-meta">{formatDate(match.finishedAt ?? match.startedAt)}</span>
      </header>

      <div className="result-body">
        {!sessionMode && storyPreview}

        <div className="result-panel">
          <div className="result-summary">
            <div className="result-kicker">{win === null ? 'Draw' : 'Winner'}</div>
            <div
              className={`result-winner ${win === 0 ? 'team-a-text' : win === 1 ? 'team-b-text' : ''}`}
            >
              {win === null
                ? `${teamLabel(match.teams[0])} & ${teamLabel(match.teams[1])}`
                : teamLabel(match.teams[win])}
            </div>
            <div className="result-score">
              <span className={win === 0 ? 'team-a-text' : ''}>{match.games[0]}</span>
              <span className="muted">–</span>
              <span className={win === 1 ? 'team-b-text' : ''}>{match.games[1]}</span>
            </div>
            <div className="result-meta">
              <span>{formatDuration(durationMs(match))}</span>
              <span>·</span>
              <span>{match.games[0] + match.games[1]} games</span>
              <span>·</span>
              <span>{match.goldenPoint ? 'Golden point' : 'Advantage'}</span>
            </div>
          </div>
          {sessionMode && (
            <div className="session-result-actions">
              <Button className="btn-lg" onClick={onNew} disabled={!canStartNext}>
                <Icon.Plus /> Next match
              </Button>
              <Button variant="secondary" onClick={onHome}>
                Session dashboard
              </Button>
              {onUndo && (
                <Button variant="ghost" onClick={onUndo}>
                  <Icon.Undo /> Undo last point
                </Button>
              )}
              {onEdit && (
                <Button variant="ghost" onClick={onEdit}>
                  Correct result
                </Button>
              )}
            </div>
          )}

          <div className="result-actions">
            <Button
              className={`btn-lg btn-ig ${rendering ? 'btn-progress' : ''}`}
              onClick={() => shareBlob(primaryBlob)}
              disabled={!primaryBlob}
            >
              {rendering ? <span className="spinner" aria-hidden="true" /> : <Icon.Instagram />}{' '}
              {primaryLabel}
            </Button>
            {videoState !== 'unavailable' && (
              <Button variant="secondary" onClick={() => shareBlob(blob)} disabled={!blob}>
                <Icon.Share /> {nativeShare ? 'Share as image' : 'Save image'}
              </Button>
            )}
            {nativeShare && (
              <Button
                variant="secondary"
                onClick={() => {
                  const b = videoState === 'ready' ? videoBlob : blob
                  if (b)
                    downloadBlob(b, storyFileName(match, b.type === 'video/mp4' ? 'mp4' : 'png'))
                }}
                disabled={videoState === 'ready' ? !videoBlob : !blob || rendering}
              >
                <Icon.Download /> {videoState === 'ready' ? 'Save video' : 'Save image'}
              </Button>
            )}
            {!sessionMode && (
              <Button variant="ghost" onClick={onNew} disabled={!canStartNext}>
                <Icon.Plus /> New match
              </Button>
            )}
            {note && <div className="note">{note}</div>}
            {nativeShare && !note && (
              <div className="note muted">
                Pick Instagram in the share sheet, then choose “Story”.
              </div>
            )}
          </div>
        </div>
        {sessionMode && storyPreview}
      </div>
    </div>
  )
}
