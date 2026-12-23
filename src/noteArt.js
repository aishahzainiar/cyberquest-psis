// Pictures and introductions for the note slides, matched by title.
// Pictures are written as emoji and shown as 3D images from src/assets/notes.
const files = import.meta.glob('./assets/notes/*.webp', { eager: true, query: '?no-inline', import: 'default' })

export function pictureUrl(emoji) {
  const name = [...emoji].map((char) => char.codePointAt(0).toString(16)).filter((code) => code !== 'fe0f').join('-')
  return files[`./assets/notes/${name}.webp`]
}

// Every picture that can be chosen, as emoji.
export const PICTURES = Object.keys(files).map((path) =>
  String.fromCodePoint(...path.slice(path.lastIndexOf('/') + 1, -5).split('-').map((code) => parseInt(code, 16))))

// title: [introduction, main picture, two small pictures]
const LESSONS = {
  '1.1 Key Terms: Risk, Threat, Vulnerability and Attack': ['Imagine leaving your front door unlocked. The open lock, the thief and the break-in all have different names in cybersecurity. Let\'s learn them!', '🏠', '🔓', '🦹'],
  '1.1.1 Types of Cybersecurity Studies': ['Protecting data, networks, apps and daily work are four different jobs. Meet the four areas of cybersecurity.', '🧑‍💻', '🌐', '📱'],
  '1.1.2 Goals of Information Security': ['Every security control has a goal. Find out what we are really trying to protect, starting with the famous CIA Triad.', '🎯', '🔒', '⚖️'],
  '1.1.3 Attackers and Hackers': ['Is every hacker a criminal? Not always! Discover who is who, and what each colour of hat means.', '🕵️', '🎩', '💻'],
  '1.2.1 Types of Security Threats and Hazards': ['Danger does not only come from hackers. A flood or a stolen laptop can stop a business too.', '⚠️', '🌊', '🦠'],
  '1.2.2 Sources of Security Threats': ['Where do threats come from? Some come from far away, and some may already be inside the building.', '🗺️', '🚪', '🎭'],

  '2.1 Security Attacks and Attack Vectors': ['Every attacker needs a way in. Learn how attacks begin and which path they take.', '🏹', '🚪', '💥'],
  '2.1.1 Classification of Security Attacks': ['Some attackers only listen quietly. Others break things. Learn how to tell them apart.', '👂', '💥', '📦'],
  '2.1.2 Types of Security Attacks': ['From spying on a target to flooding a website with traffic, see how the most common attacks work.', '🚨', '🔭', '🌊'],
  '2.1.2 Types of Malicious Code': ['Viruses, worms, Trojans and more. Scan the shadows to meet the malware family and find out what each one wants.', '👾', '🐛', '🐴'],
  '2.2.1 Impersonation-based Social Engineering': ['The easiest thing to hack may be a person. See the tricks that attackers use when they pretend to be someone else.', '🎭', '📞', '👀'],
  '2.2.2 Computer-based Social Engineering: Phishing': ['"Your account will be closed today!" Would you click? Learn how to spot the bait before you bite.', '🎣', '📧', '🔗'],
  '2.2.3 Mobile-based Social Engineering': ['Your phone is always with you, and so are the scammers. Learn which messages, calls and apps to watch out for.', '📱', '💬', '🚩'],
  '2.3.1 Cyber Kill Methodology Flow': ['A cyberattack happens step by step. If you know the steps, you can stop the attacker early.', '🪜', '🔭', '🛑'],

  '3.1 Levels of IT Infrastructure': ['An IT system is like a building with several floors. Each level needs its own protection.', '🏢', '💾', '🌐'],
  '3.2.1 Classification of Infrastructure Security': ['One lock is not enough. See how devices, media and networks are protected together.', '🧱', '💻', '💿'],
  '3.2.2 Common Security Infrastructure': ['Firewalls, VPNs and even fake systems that trap hackers. Meet the guards of a network.', '🏰', '🔥', '🍯'],
  '3.3 Common Malware': ['How does malware spread, and what does it do once it is inside? Scan each shadow to investigate.', '🦠', '🪱', '⌨️'],
  '3.3.1 Malicious Software Protection Programs': ['For every type of malware, there is a defence. Build your own protection toolbox.', '🛡️', '💊', '🧰'],
  '3.4 Protection of Physical Equipment': ['Strong passwords cannot stop a fire or a thief. Computers need protection in the real world too.', '🔐', '🧯', '📹'],
  '3.5 Application Security Hardening': ['Why does your computer always ask to update? Each update closes a door that attackers could use.', '🛠️', '🩹', '🐞'],
  '3.6 Cybersecurity and InfoSec Tools': ['Time to open the toolbox! See what security professionals use to scan, study and investigate.', '🧰', '🔎', '🦈'],

  '4.1.1 Security Policy Governance and Management': ['Who makes the security rules, and who makes sure that they are followed? Meet the two teams.', '🏛️', '📜', '🤝'],
  '4.1.2 Information Classification': ['A poster and a medical record should not be treated the same way. Learn how to label information.', '🗂️', '🏷️', '🔒'],
  '4.1.3 Security Policy Document': ['Good rules are written down. See why every organization needs a security policy document.', '📜', '🖊️', '✅'],
  '4.1.4 Username and Password Management': ['Could someone guess your password in five seconds? Learn how to build one that is hard to break.', '🔑', '💪', '🔐'],
  '4.1.5 File and Folder Permissions': ['Who can read it? Who can change it? Permissions decide what each person can do with a file.', '📁', '👀', '✏️'],
  '4.1.6 Protecting Data': ['Secret codes, tokens and fingerprints. Discover four ways to keep data away from strangers.', '🔏', '🧬', '📲'],
  '4.2 Security Procedures and Policies': ['May you play games on an office computer? Can visitors enter the server room? Policies give the answer.', '📋', '🚷', '🖥️'],
  '4.3 Privilege Management': ['Not everyone needs the master key. Learn how to give each person the right access.', '🗝️', '👥', '👤'],
  '4.3 Single Sign-On (SSO)': ['One login, many applications. It sounds perfect, but is it always? Let\'s find out.', '🎟️', '🔑', '🚀'],
  '4.3 Auditing': ['Computers remember what users do. Learn how audit logs help us to find problems.', '🔎', '📊', '🧾'],

  '5.1.1 Information Assurance and Information Security': ['They sound the same, but they are not twins. Learn the difference between IA and InfoSec.', '⚖️', '🛡️', '🤝'],
  '5.1.2 Risk Identification': ['You cannot protect something if you do not know that you have it. Start by finding what is valuable and what could go wrong.', '🔍', '💎', '⚠️'],
  '5.2.1 The 5 Pillars of Information Assurance': ['Strong buildings stand on strong pillars. Information assurance has five of them.', '🏛️', '🔒', '✅'],
  '5.2.2 Plan-Do-Check-Act (PDCA) Model': ['Security is never finished. Four simple steps help an organization to keep improving.', '🔄', '📝', '📈'],
  '5.3.1 Laws and Regulations': ['Cybercrime can lead to a courtroom. See which laws protect data, ideas and computer systems.', '⚖️', '👮', '📚'],
  '5.3.2 Security Awareness and Training': ['The best firewall can be a well-trained person. See how training turns staff into defenders.', '🎓', '🧠', '🏆'],
}

// Pictures for flip cards. Titles are matched without numbers, brackets or capitals.
const CARDS = {
  'risk': '🎲', 'threat': '⚠️', 'vulnerability': '🔓', 'attack': '💥',
  'information security': '🔐', 'network security': '🌐', 'application security': '📱', 'operational security': '🏢',
  'confidentiality': '🔒', 'integrity': '✅', 'availability': '⏰', 'authentication': '🪪', 'non-repudiation': '🖊️', 'accountability': '🧾',
  'hacker': '🧑‍💻', 'attacker': '🦹', 'threat actor': '🎭', 'types of hackers': '🎩',
  'malicious code': '👾', 'natural disaster': '🌊', 'hacking': '💻', 'theft': '💰',
  'external': '🌍', 'internal': '🏢', 'unstructured': '🎲', 'structured': '♟️',
  'security attack': '🚨', 'attack vector': '🏹', 'passive attack': '👂', 'active attack': '💥', 'insider attack': '🕵️', 'distribution attack': '📦', 'simple tip': '💡',
  'reconnaissance attack': '🔭', 'access attack': '🚪', 'dos and ddos attack': '🌊', 'malicious code attack': '👾',
  'virus': '🦠', 'worm': '🪱', 'trojan': '🐴', 'trojan horse': '🐴', 'ransomware': '💰', 'spyware': '🕵️', 'adware': '📢', 'rootkit': '🥷', 'botnet': '🤖', 'bot': '🤖', 'backdoor': '🚪', 'cryptojacker': '🪙', 'keylogger': '⌨️', 'fileless malware': '👻', 'real example': '📰',
  'impersonation': '🎭', 'reverse social engineering': '🔄', 'vishing': '📞', 'eavesdropping': '👂', 'shoulder surfing': '👀', 'dumpster diving': '🗑️', 'tailgating': '🚶', 'how to protect yourself': '🛡️',
  'types of phishing': '🎣', 'phishing techniques': '🔗', 'protection': '🛡️',
  'smishing': '💬', 'messaging app scams': '📲', 'qr code phishing': '🔳', 'malicious mobile apps': '📱', 'pop-up and fake alerts': '🔔', 'warning signs': '🚩', 'stay safe': '🛡️',
  'reconnaissance': '🔭', 'delivery': '📦', 'exploitation': '🔓', 'installation': '📥',
  'data': '💾', 'application': '📱', 'network': '🌐', 'physical': '🏢',
  'devices': '💻', 'media': '💿', 'security topologies': '🗺️', 'intrusion detection': '🚨', 'security baseline': '📏', 'application hardening': '🛠️',
  'firewall': '🔥', 'virtual private network': '🔐', 'intrusion detection system': '🚨', 'honeypot': '🍯', 'demilitarized zone': '🚧', 'network monitoring / diagnostic': '📊',
  'phishing tools': '🧰', 'phishing kits': '🎣', 'antivirus': '💊', 'antimalware': '🛡️', 'endpoint protection program': '💻', 'endpoint detection and response': '🔎', 'ids / ips': '🚨', 'web filtering / secure web gateway': '🌐', 'email security': '📧', 'patch management': '🩹', 'backup and recovery': '💾', 'siem': '📊',
  'access control': '🪪', 'environment protection': '🧯',
  'service pack': '📦', 'security patch': '🩹', 'hotfix': '🔥', 'cold fix': '❄️', 'bug fix': '🐞', 'example': '💡',
  'nmap': '🗺️', 'wireshark': '🦈', 'autopsy': '🔬', 'ftk imager': '💽', 'important': '⚠️',
  'governance': '🏛️', 'management': '🧑‍💼', 'key elements': '🧩',
  'confidential': '🔒', 'public': '🌍', 'why it matters': '⭐', 'a strong password': '💪', 'best practices': '🌟',
  'read': '👀', 'write': '✏️', 'modify': '🛠️', 'execute': '▶️', 'full control': '👑', 'no access': '⛔',
  'data encryption': '🔏', 'security tokens': '📲', 'multi-factor authentication': '🔑', 'biometrics': '🧬',
  'acceptable use policy': '📋', 'physical access control policy': '🚷', 'user management': '👤', 'group management': '👥',
  'how it works': '⚙️', 'benefits': '🎁', 'challenges': '🧗', 'protocols': '📜',
  'privilege auditing': '🗝️', 'usage auditing': '📈', 'escalation auditing': '🪜',
  'information assurance': '🤝', 'assets identification': '💎', 'risk identification': '🎲', 'threat identification': '⚠️', 'vulnerabilities': '🔓',
  'plan': '📝', 'do': '🚀', 'check': '🔍', 'act': '🛠️',
  'law': '⚖️', 'regulation': '📜', 'types of laws': '📚', 'why it is important': '⭐', 'key components': '🧩',
}

// The number in front may change, so titles are matched without it.
const bare = (title) => title.replace(/^[\d.]+\s+/, '').toLowerCase()
const BY_NAME = Object.fromEntries(Object.entries(LESSONS).map(([title, lesson]) => [bare(title), lesson]))

export function lessonFor(title) {
  const [intro, main, ...extras] = BY_NAME[bare(title)] ?? ['Ready to learn something new? Let\'s begin!', '📘', '💡', '⭐']
  return { intro, main, extras }
}

export function cardPicture(title) {
  const key = title.toLowerCase().replace(/^\d+\.\s*/, '').replace(/\s*\([^)]*\)/g, '').trim()
  return CARDS[key] ?? '💡'
}
