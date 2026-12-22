import { useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import StepHeader from '../components/StepHeader.jsx'
import { GYMS, getSettings, saveSettings } from '../data/settings.js'

export default function Welcome() {
  const [gym, setGym] = useState(() => getSettings().gym)

  return (
    <>
      <StepHeader step={1} />
      <h1>Where do you train?</h1>
      <p className="meta">SetSense helps you set up machines, counts your reps and times your rest when you train alone.</p>
      <fieldset className="choices">
        <legend className="visually-hidden">Your gym</legend>
        {GYMS.map((g) => (
          <label key={g.id} className="choice">
            <input type="radio" name="gym" value={g.id} checked={gym === g.id} onChange={() => setGym(g.id)} />
            {g.name}
            {g.note && <span className="meta">{g.note}</span>}
          </label>
        ))}
      </fieldset>
      {!GYMS.find((g) => g.id === gym)?.hasMachines && (
        <p className="meta">We don't have its machine list yet. You can still scan name plates or log sets by hand.</p>
      )}
      <BigButton to="/camera" onClick={() => saveSettings({ gym })}>
        Continue
      </BigButton>
      <p className="meta">You can change this anytime in Profile.</p>
    </>
  )
}
