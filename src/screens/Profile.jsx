import { useEffect, useState } from 'react'
import { CUES } from '../tracking/cues.js'
import { CUE_OUTPUTS, GYMS, deleteAllData, getSettings, saveSettings } from '../data/settings.js'

/** @typedef {import('../data/settings.js').Settings} Settings */

// Screen 15. Each row shows its current value; tapping it opens the options right below,
// so changing a setting never leaves this screen.

/** @param {number} sec */
const formatRest = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

const GYM_OPTIONS = GYMS.map((g) => /** @type {[string, string]} */ ([g.id, g.name]))
const REST = [60, 90, 120, 180].map((s) => /** @type {[number, string]} */ ([s, formatRest(s)]))
/** @type {[Settings['cueVolume'], string][]} */
const VOLUMES = [
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
]

/**
 * @template T
 * @param {[T, string][]} options
 * @param {T} value
 */
const labelOf = (options, value) => options.find(([id]) => id === value)?.[1]

export default function Profile({ covered = false }) {
  const [settings, setSettings] = useState(getSettings)
  const [open, setOpen] = useState(/** @type {string | null} */ (null))
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!confirmDelete || covered) return
    const onBack = (e) => {
      e.preventDefault()
      setConfirmDelete(false)
    }
    window.addEventListener('setsense:back', onBack)
    return () => window.removeEventListener('setsense:back', onBack)
  }, [confirmDelete, covered])

  /** @param {Partial<Settings>} patch */
  const update = (patch) => setSettings(saveSettings(patch))
  /** Save the picked option and close the row. @param {Partial<Settings>} patch */
  const pick = (patch) => {
    update(patch)
    setOpen(null)
  }
  /** @param {string} id */
  const row = (id) => ({ isOpen: open === id, onToggle: () => setOpen(open === id ? null : id) })

  return (
    <>
      <header className="profile-hero">
        <span className="screen-kicker">Your training setup</span>
        <h1>Profile</h1>
        <p>Personalise your gym, rest, cues and privacy.</p>
        <div className="profile-hero-chips" aria-label="Current training setup">
          <span>{GYMS.find((g) => g.id === settings.gym)?.short ?? 'Gym not set'}</span>
          <span>{formatRest(settings.restSec)} rest</span>
        </div>
      </header>

      <section aria-labelledby="training">
        <h2 id="training" className="section-label">
          Training · tap a row to change it
        </h2>
        <SettingRow label="Change gym" value={GYMS.find((g) => g.id === settings.gym)?.short ?? 'Not set'} {...row('gym')}>
          <Options label="My gym" options={GYM_OPTIONS} value={settings.gym} onChange={(gym) => pick({ gym })} />
        </SettingRow>
        <SettingRow label="Default rest" value={formatRest(settings.restSec)} {...row('rest')}>
          <Options
            label="Default rest"
            row
            options={REST}
            value={settings.restSec}
            onChange={(restSec) => pick({ restSec })}
          />
          <p className="meta">You can still add or skip time on the rest screen.</p>
        </SettingRow>
      </section>

      <section aria-labelledby="cues">
        <h2 id="cues" className="section-label">
          Cues and devices
        </h2>
        <SettingRow label="Cues play through" value={labelOf(CUE_OUTPUTS, settings.cueOutput)} {...row('output')}>
          <Options
            label="Cues play through"
            row
            options={CUE_OUTPUTS}
            value={settings.cueOutput}
            onChange={(cueOutput) => pick({ cueOutput })}
          />
          {settings.cueOutput === 'earbuds' && (
            <p className="meta">Connect your earbuds in your phone's Bluetooth settings first.</p>
          )}
        </SettingRow>
        <SettingRow label="Cue volume" value={labelOf(VOLUMES, settings.cueVolume)} {...row('volume')}>
          {/* Stays open and plays a cue, so you can hear each level before choosing. */}
          <Options
            label="Cue volume"
            row
            options={VOLUMES}
            value={settings.cueVolume}
            onChange={(cueVolume) => {
              update({ cueVolume })
              CUES.slow.play()
            }}
          />
        </SettingRow>
        <SettingRow label="Heart rate device" value={settings.heartRate ?? 'Not connected'} {...row('hr')}>
          <HeartRate device={settings.heartRate} onChange={(heartRate) => update({ heartRate })} />
        </SettingRow>
      </section>

      <section aria-labelledby="privacy">
        <h2 id="privacy" className="section-label">
          Privacy
        </h2>
        <label className="setting-row">
          <span>Share workouts</span>
          <span className="setting-value">{settings.shareWorkouts ? 'On' : 'Off'}</span>
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={settings.shareWorkouts}
            onChange={(e) => update({ shareWorkouts: e.target.checked })}
          />
        </label>
        <p className="meta small">Your log is saved on this phone only. No video is ever stored.</p>

        {confirmDelete ? (
          <div className="card danger-card" role="alert">
            <strong>Delete everything on this phone?</strong>
            <p className="meta">Your logs, plan and settings are removed. This can't be undone.</p>
            <div className="button-pair">
              <button className="big-button secondary" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
              <button
                className="big-button danger"
                onClick={() => {
                  deleteAllData()
                  location.hash = '#/' // back to onboarding, like a fresh install
                }}
              >
                Delete
              </button>
            </div>
          </div>
        ) : (
          <button className="setting-row danger-link" onClick={() => setConfirmDelete(true)}>
            Delete my data
          </button>
        )}
      </section>

      <a className="setting-row" href="#/help">
        <span>Help and cue guide</span>
        <span className="chevron" aria-hidden="true">
          ›
        </span>
      </a>
    </>
  )
}

/**
 * A row with its value on the right. Tapping it shows the options below it.
 * @param {{ label: string, value?: string, isOpen: boolean, onToggle: () => void, children: import('react').ReactNode }} props
 */
function SettingRow({ label, value, isOpen, onToggle, children }) {
  return (
    <>
      <button className="setting-row" aria-expanded={isOpen} onClick={onToggle}>
        <span>{label}</span>
        <span className="setting-value">{value}</span>
        <span className="chevron" aria-hidden="true">
          ›
        </span>
      </button>
      {isOpen && <div className="setting-options">{children}</div>}
    </>
  )
}

/**
 * Radio options, one per [value, text] pair.
 * @template {string | number} T
 * @param {{ label: string, options: [T, string][], value: T, onChange: (value: T) => void, row?: boolean }} props
 */
function Options({ label, options, value, onChange, row }) {
  return (
    <fieldset className={`choices${row ? ' row' : ''}`}>
      <legend className="visually-hidden">{label}</legend>
      {options.map(([id, text]) => (
        <label key={id} className="choice">
          <input type="radio" name={label} checked={value === id} onChange={() => onChange(id)} />
          {text}
        </label>
      ))}
    </fieldset>
  )
}

/**
 * Heart rate straps use the standard Bluetooth heart rate service. Web Bluetooth works in
 * Chrome on Android; elsewhere we say so instead of showing a button that does nothing.
 * @param {{ device: string | null, onChange: (device: string | null) => void }} props
 */
function HeartRate({ device, onChange }) {
  const [status, setStatus] = useState('')

  if (device) {
    return (
      <button className="big-button secondary" onClick={() => onChange(null)}>
        Disconnect {device}
      </button>
    )
  }

  async function connect() {
    setStatus('Looking for devices…')
    try {
      // @ts-ignore Web Bluetooth isn't in TypeScript's DOM types yet.
      const found = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }] })
      onChange(found.name || 'Heart rate strap')
      setStatus('')
    } catch {
      setStatus('No device connected. Make sure the strap is on and nearby, then try again.')
    }
  }

  return (
    <>
      <p className="meta">Optional. A chest strap or watch lets SetSense show your heart rate while you rest.</p>
      {'bluetooth' in navigator ? (
        <button className="big-button secondary" onClick={connect}>
          Connect a device
        </button>
      ) : (
        <p className="meta">This browser can't connect to Bluetooth. Try Chrome on Android.</p>
      )}
      {status && (
        <p className="meta" role="status">
          {status}
        </p>
      )}
    </>
  )
}
