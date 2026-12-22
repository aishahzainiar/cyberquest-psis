import { setLanguage, useLanguage } from './lang'
import './LanguageSwitch.css'

const LANGUAGES = [['en', 'English', 'EN'], ['ms', 'Melayu', 'BM']]

// The English and Malay buttons in the corner of every page.
export default function LanguageSwitch() {
  const language = useLanguage()
  return (
    <div className="language-switch" role="group" aria-label="Language" translate="no">
      {LANGUAGES.map(([id, name, short]) => (
        <button type="button" key={id} lang={id} aria-label={name} aria-pressed={language === id} onClick={() => setLanguage(id)}>
          <span>{name}</span><b>{short}</b>
        </button>
      ))}
    </div>
  )
}
