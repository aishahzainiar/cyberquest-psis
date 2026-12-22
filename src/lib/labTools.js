// Small tools for the cipher, firewall and log labs.
export function caesar(text, shift) {
  return text.replace(/[a-z]/gi, (letter) => {
    const base = letter <= 'Z' ? 65 : 97
    return String.fromCharCode(((letter.charCodeAt(0) - base + shift + 26) % 26) + base)
  })
}

export function fromBase64(text) {
  try {
    const bytes = Uint8Array.from(atob(text.trim()), (letter) => letter.charCodeAt(0))
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

export const toBase64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))

// The first rule that fits decides, exactly as in a real firewall.
export function decide(flow, rules, fallback) {
  const rule = rules.find((item) =>
    (item.source === 'any' || item.source === flow.source) && (item.port === 'any' || Number(item.port) === flow.port))
  return rule ? rule.action : fallback
}

export const firewallState = (flows, rules, fallback) =>
  Object.fromEntries(flows.map((flow) => [`flow:${flow.id}`, decide(flow, rules, fallback)]))
