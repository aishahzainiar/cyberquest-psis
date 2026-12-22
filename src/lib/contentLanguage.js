import { addContent, getLanguage, onMissing } from '../lang'
import { supabase } from './supabase'

// Brings the Malay of the learning content from the database. See supabase/translations.sql.
// The texts of a page are collected for a moment and sent together, and each text is asked for once.
const BATCH = 200
const LONGEST = 8000
const asked = new Set()
let waiting = new Set()
let timer = 0
let resting = '' // 'login', 'error' or 'no-sql': nothing is asked for now

const showAgain = () => { resting = ''; addContent({}) } // the pages ask for their texts again

async function send() {
  timer = 0
  const texts = [...waiting]
  waiting = new Set()
  const { data } = await supabase.auth.getSession()
  if (!data.session) {
    resting = 'login'
    return
  }
  texts.forEach((text) => asked.add(text))
  for (let start = 0; start < texts.length; start += BATCH) {
    const { data: found, error } = await supabase.rpc('translate', { p_texts: texts.slice(start, start + BATCH) })
    if (error) {
      texts.slice(start).forEach((text) => asked.delete(text))
      resting = ['PGRST202', '42883'].includes(error.code) ? 'no-sql' : 'error'
      if (resting === 'error') setTimeout(showAgain, 15000)
      return
    }
    if (Object.keys(found).length > 0) addContent(found)
  }
}

onMissing((text) => {
  if (resting || getLanguage() !== 'ms' || asked.has(text) || text.length > LONGEST) return
  waiting.add(text)
  timer ||= setTimeout(send, 30)
})

supabase.auth.onAuthStateChange((event, session) => {
  if (session && resting === 'login') setTimeout(showAgain)
})
