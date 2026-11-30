import { useRef } from 'react'
import { THEMES, useTheme } from '../store/theme'

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()
  const panel = useRef<HTMLDivElement>(null)
  const current = THEMES.find(item => item.id === theme)!

  return (
    <>
      <button className="menubar__item theme-trigger" popoverTarget="theme-picker" title={`Themes · ${current.name}`} aria-label={`Change theme, current: ${current.name}`}>
        <span aria-hidden>◐</span> <span>Themes</span>
      </button>
      <div
        ref={panel}
        id="theme-picker"
        className="theme-picker glass"
        popover="auto"
        role="dialog"
        aria-labelledby="theme-picker-title"
        onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation() }}
        onToggle={event => {
          if (event.newState === 'open') panel.current?.querySelector<HTMLInputElement>('input:checked')?.focus()
        }}
      >
        <div className="theme-picker__head">
          <div><span className="theme-picker__eyebrow">MAKE YOURSELF AT HOME</span><h2 id="theme-picker-title">A different kind of magic.</h2></div>
          <button className="icon-btn" popoverTarget="theme-picker" popoverTargetAction="hide" aria-label="Close themes">✕</button>
        </div>
        <fieldset className="theme-picker__options">
          <legend>Choose your application theme</legend>
          {THEMES.map(item => (
            <label key={item.id} className={`theme-option theme-option--${item.id}`}>
              <input type="radio" name="application-theme" value={item.id} checked={theme === item.id} onChange={() => setTheme(item.id)} />
              <span className="theme-preview" aria-hidden><i /><i /><i /><b>{item.icon}</b></span>
              <span className="theme-option__copy"><small>{item.tag}</small><strong>{item.name}</strong><span>{item.description}</span></span>
              <span className="theme-option__check" aria-hidden>{theme === item.id ? '✓' : ''}</span>
            </label>
          ))}
        </fieldset>
        <p className="theme-picker__foot">Instantly applied everywhere. Your workshop keeps running.</p>
        <span className="theme-picker__status" role="status">{current.name} theme active</span>
      </div>
    </>
  )
}
