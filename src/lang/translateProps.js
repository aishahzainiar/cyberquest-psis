import { getLanguage, t } from './index'

// A component such as Link shows its children itself, so they are translated here too.
const PROPS = ['placeholder', 'aria-label', 'title', 'alt', 'label']
const isText = (child) => typeof child === 'string' || typeof child === 'number'
const isGap = (child) => child === null || child === undefined || typeof child === 'boolean'

// "Chapter ", 3 and " of 5" are one text in JSX. They are translated together, and the places
// of the other children do not change, so React keeps their state.
function translateChildren(children) {
  if (typeof children === 'string') return t(children)
  if (!Array.isArray(children)) return children
  const next = [...children]
  for (let start = 0; start < next.length; start += 1) {
    if (Array.isArray(next[start])) next[start] = translateChildren(next[start])
    if (!isText(next[start])) continue
    let end = start
    while (end + 1 < next.length && (isText(next[end + 1]) || isGap(next[end + 1]))) end += 1
    const run = next.slice(start, end + 1).filter(isText)
    const whole = run.join('')
    const malay = t(whole)
    if (run.length > 1 && malay !== whole) next.fill(null, start, end + 1)[start] = malay
    else for (let i = start; i <= end; i += 1) next[i] = t(next[i])
    start = end
  }
  return next
}

// translate="no" keeps the texts of an element as they are.
export default function translateProps(type, props) {
  if (getLanguage() !== 'ms' || props.translate === 'no') return props
  const next = { ...props, children: translateChildren(props.children) }
  if (props.children === undefined) delete next.children
  if (type === 'option' && props.value === undefined) next.value = props.children // the value stays English
  for (const name of typeof type === 'string' ? PROPS : ['aria-label']) if (typeof props[name] === 'string') next[name] = t(props[name])
  return next
}
