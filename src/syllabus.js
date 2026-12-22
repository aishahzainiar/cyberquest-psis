import { topicCards } from './topicCards'

// The syllabus: the chapters, their subtopics, and what each subtopic is about.
// The database keeps the number of the subtopic, such as 1.2, with every note, question and lab.
const SUBTOPICS = [
  ['1.1', 'Cybersecurity fundamentals', 'Explain cybersecurity fundamentals.', [
    ['1.1.1', 'Describe types of cybersecurity studies', ['Information security', 'Network security', 'Application security', 'Operational security']],
    ['1.1.2', 'Identify goals of information security', ['Confidentiality (RBAC)', 'Integrity (encryption, recovery testing)', 'Availability', 'Authentication', 'Non-repudiation (digital signatures)', 'Accountability']],
    ['1.1.3', 'Describe attackers and hackers', ['White hat hacker', 'Black hat hacker', 'Grey hat hacker', 'Script kiddies']],
  ]],
  ['1.2', 'Security threats & hazards', 'Determine security threats and hazards.', [
    ['1.2.1', 'Identify types of security threats and hazards', ['Malicious code', 'Hacking', 'Natural disaster', 'Theft']],
    ['1.2.2', 'Identify sources of security threats', ['External', 'Internal', 'Unstructured', 'Structured']],
  ]],

  ['2.1', 'Security attacks', 'Explain security attacks.', [
    ['2.1.1', 'Describe classification of security attacks', ['Passive attacks', 'Active attacks', 'Insider attacks', 'Distribution attacks']],
    ['2.1.2', 'Identify types of security attacks', ['Reconnaissance attack', 'Access attack', 'DoS / DDoS', 'Malicious code attack']],
  ]],
  ['2.2', 'Social engineering', 'Determine common types of social engineering.', [
    ['2.2.1', 'Describe impersonation-based social engineering', ['Impersonation (vishing)', 'Eavesdropping', 'Shoulder surfing', 'Dumpster diving', 'Reverse social engineering', 'Tailgating']],
    ['2.2.2', 'Identify computer-based social engineering', ['Types of phishing', 'Phishing tools', 'Phishing emails']],
    ['2.2.3', 'Identify mobile-based social engineering', []],
  ]],
  ['2.3', 'Cyber kill methodology', 'Determine cyber kill methodology.', [
    ['2.3.1', 'Define cyber kill methodology flow', ['Reconnaissance', 'Delivery', 'Exploitation', 'Installation']],
  ]],

  ['3.1', 'IT infrastructure levels', 'Explain level of IT infrastructures types.', [
    ['3.1.1', 'Classify the IT infrastructures', ['Data', 'Application', 'Network', 'Physical']],
  ]],
  ['3.2', 'Infrastructure security', 'Examine common types of infrastructure security.', [
    ['3.2.1', 'Describe classification of infrastructure security', ['Devices', 'Media', 'Security topologies', 'Intrusion detection', 'Security baseline', 'Application hardening']],
    ['3.2.2', 'Discover common infrastructure security', ['Firewalls', 'Virtual Private Networks (VPN)', 'Intrusion Detection System (IDS)', 'Honeypots', 'Demilitarized Zone (DMZ)', 'Network monitoring / diagnostic']],
  ]],
  ['3.3', 'Malware protection', 'Discover protection against malicious code (malware).', [
    ['3.3.1', 'Identify malicious software protection programs', []],
  ]],
  ['3.4', 'Physical protection', 'Determine protection of physical equipment.', [
    ['3.4.1', 'Identify physical computer and network equipment protection methods', ['Access control (physical barriers, biometrics)', 'Environment (wireless cells, location shielding, fire suppression)']],
  ]],
  ['3.5', 'Application hardening', 'Describe application security hardware hardening.', [
    ['3.5.1', 'Identify the application security hardening', ['Service packs', 'Security patches', 'Hotfixes', 'Cold fix', 'Bug fix']],
  ]],
  ['3.6', 'Cybersecurity tools', 'Apply various tools in cybersecurity and information security.', [
    ['3.6.1', 'Discuss the tools used to mitigate security issues', ['Network Mapper (Nmap)', 'Wireshark', 'Autopsy', 'FTK Imager']],
  ]],

  ['4.1', 'Security policy', 'Explain security policy.', [
    ['4.1.1', 'Identify information security policy governance and management', []],
    ['4.1.2', 'Identify information classification', []],
    ['4.1.3', 'Identify security policy document', []],
    ['4.1.4', 'Apply usernames and password management', []],
    ['4.1.5', 'Apply file and folder permission', []],
    ['4.1.6', 'Apply protecting data', ['Data encryption', 'Security tokens', 'Biometrics', 'Multi-factor authentication']],
  ]],
  ['4.2', 'Security procedures', 'Show security procedures.', [
    ['4.2.1', 'Identify security procedures and policies', ['Acceptable use policy', 'Physical access control policies']],
  ]],
  ['4.3', 'Privilege management', 'Show privilege management.', [
    ['4.3.1', 'Identify the example of privilege management', ['User and group management', 'Single sign-on', 'Auditing (privilege, usage, escalation)']],
  ]],

  ['5.1', 'Risk management', 'Discover risk identification, risk analysis and risk management.', [
    ['5.1.1', 'Identify the difference between information assurance and information security', []],
    ['5.1.2', 'Identify risk identification', ['Assets identification', 'Risk identification', 'Threat identification', 'Vulnerabilities']],
  ]],
  ['5.2', 'Information assurance methodology', 'Explain methodology in information assurance.', [
    ['5.2.1', 'Identify the 5 pillars of information assurance', []],
    ['5.2.2', 'Describe Plan Do Check Act (PDCA) model', []],
  ]],
  ['5.3', 'Laws, regulations & strategy', 'Describe practices, regulations and plan information assurance strategy.', [
    ['5.3.1', 'Describe laws and regulations', ['Computer laws', 'Intellectual property laws', 'Privacy laws', 'International laws and acts']],
    ['5.3.2', 'Describe security awareness and training', []],
  ]],
].map(([code, name, aim, points]) => ({ code, name, aim, points, chapter: chapterOf(code) }))

export const ALL_SUBTOPICS = SUBTOPICS

export const CHAPTERS = topicCards.map(({ number, title }) => ({
  number, title, subtopics: SUBTOPICS.filter((item) => item.chapter === number),
}))

export function chapterOf(code) {
  return Number(String(code).split('.')[0])
}

// An admin may add a chapter that is not in the list above.
export function subtopicOf(code) {
  return SUBTOPICS.find((item) => item.code === code) ?? { code, name: 'Notes', aim: '', points: [], chapter: chapterOf(code) }
}

export const subtopicPath = (code) => `/student/topics/${chapterOf(code)}/${code}`

// In the order of the syllabus: 1.1, 1.2, 2.1.
export function bySubtopic(a, b) {
  const [x, y] = [a, b].map((item) => (item.subtopic ?? '99.9').split('.').map(Number))
  return x[0] - y[0] || x[1] - y[1]
}
