import { useState } from 'react'

// The code that students type to join a class, with a button to copy it.
export default function ClassCode({ code, label = 'Class code' }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false) // the code is on the screen anyway
    }
  }

  return (
    <p className="class-code">
      <span>{label}</span>
      <strong translate="no">{code}</strong>
      <button type="button" className="class-btn" onClick={copy}>{copied ? '✓ Copied' : 'Copy'}</button>
    </p>
  )
}
