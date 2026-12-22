import { useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import StepHeader from '../components/StepHeader.jsx'
import { CUE_OUTPUTS, getSettings, saveSettings } from '../data/settings.js'
import { CUES } from '../tracking/cues.js'

export default function AudioCues() {
  const [output, setOutput] = useState(() => getSettings().cueOutput)

  return (
    <>
      <StepHeader step={3} back="/camera" />
      <h1>Audio cues</h1>
      <p className="meta">SetSense uses short sounds, so you don't need to look at your phone mid-set.</p>
      <fieldset className="choices row">
        <legend>Play sounds through</legend>
        {CUE_OUTPUTS.map(([id, label]) => (
          <label key={id} className="choice">
            <input type="radio" name="output" value={id} checked={output === id} onChange={() => setOutput(id)} />
            {label}
          </label>
        ))}
      </fieldset>
      {output === 'earbuds' && <p className="meta">Connect your earbuds in your phone's Bluetooth settings first.</p>}

      <h2>Test each sound</h2>
      {Object.entries(CUES).map(([key, cue]) => (
        <div key={key} className="card cue-row">
          <div>
            <strong>{cue.sound}</strong>
            <p className="meta">{cue.when}</p>
          </div>
          <BigButton variant="secondary" onClick={cue.play} aria-label={`Play ${cue.sound}`}>
            ▶ Play
          </BigButton>
        </div>
      ))}
      <p className="meta">No sound? Turn up the volume and check the silent switch.</p>

      <BigButton to="/plan" onClick={() => saveSettings({ cueOutput: output, onboarded: true })}>
        Start
      </BigButton>
    </>
  )
}
