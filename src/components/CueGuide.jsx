import { useState } from 'react'

/** @typedef {import('../tracking/cues.js').Cue} Cue */

// What each cue sounds like and when it plays, with optional ▶ buttons to hear them.
// Used by Help (16) and Get ready (8). Styles: .cue-guide, .play-button, .text-link in global.css.
/** @param {{ cues: Cue[], playLabel: string }} props */
export default function CueGuide({ cues, playLabel }) {
  const [showPlay, setShowPlay] = useState(false)
  return (
    <>
      <dl className="cue-guide">
        {cues.map((cue) => (
          <div key={cue.sound}>
            <dt>{cue.sound}</dt>
            <dd>
              {cue.when}
              {showPlay && (
                <button className="play-button" onClick={cue.play} aria-label={`Play ${cue.sound}`}>
                  ▶
                </button>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <button className="text-link" onClick={() => setShowPlay(!showPlay)}>
        {showPlay ? 'Done playing' : playLabel}
      </button>
    </>
  )
}
