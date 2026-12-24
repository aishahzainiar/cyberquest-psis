// How BYTE reads a question. English, Malay and short chat words with the same meaning become one word,
// so a Malay question also finds an English note.
const SAME = [
  ['malware', 'malicious (?:code|software|program|app)s?', 'perisian (?:hasad|berniat jahat|jahat)', 'kod (?:hasad|berniat jahat|jahat)', 'malwares?'],
  ['mfa', '(?:multi|two|dua|pelbagai) ?(?:-| )?factor (?:authentication)?', 'pengesahan (?:pelbagai|dua|berbilang) faktor', '2fa', 'otp'],
  ['sso', 'single sign on', 'log masuk tunggal', 'daftar masuk tunggal'],
  ['vpn', 'virtual private networks?', 'rangkaian (?:persendirian|peribadi) maya'],
  ['ids', 'intrusion detection(?: systems?)?', '(?:sistem )?pengesanan pencerobohan'],
  ['dmz', 'demilitari[sz]ed zones?', 'zon bebas tentera'],
  ['ddos', 'distributed denial of service'],
  ['dos', 'denial of service'],
  ['aup', 'acceptable use polic(?:y|ies)', 'dasar penggunaan (?:boleh diterima|dibenarkan)'],
  ['pdca', 'plan do check act'],
  ['cia triad', 'cia(?! triad)', 'triad cia'],
  ['killchain', '(?:cyber )?kill (?:chain|methodology)', 'rantaian (?:serangan|pembunuhan)(?: siber)?', 'metodologi (?:cyber )?kill'],
  ['socialengineering', 'social engineering', 'kejuruteraan sosial'],
  ['nonrepudiation', 'non repudiation', 'tanpa (?:sangkalan|penafian)', 'tidak boleh (?:dinafikan|disangkal)'],
  ['infosec', 'information security', 'keselamatan maklumat'],
  ['cybersecurity', 'cyber ?security', 'keselamatan siber', 'sekuriti siber'],
  ['phishing', 'phising', 'fishing', 'pishing', 'pancingan data'],
  ['password', 'passwords?', 'pasword', 'passwd', 'kata ?laluan', 'katalaluan', 'kata kunci'],
  ['hacker', 'hackers?', 'penggodam', 'peng?godam'],
  ['hacking', 'hack', 'hacked', 'menggodam', 'penggodaman', 'godam', 'digodam'],
  ['attacker', 'attackers?', 'penyerang'],
  ['attack', 'attacks?', 'serangan'],
  ['threat', 'threats?', 'ancaman'],
  ['hazard', 'hazards?', 'bahaya'],
  ['vulnerability', 'vulnerabilit(?:y|ies)', 'kelemahan', 'kerentanan', 'keterdedahan'],
  ['risk', 'risks?', 'risiko'],
  ['asset', 'assets?', 'aset'],
  ['firewall', 'firewalls?', 'tembok api', 'dinding api'],
  ['backup', 'back ?ups?', 'sandaran'],
  ['encryption', 'encrypt(?:ed|ion)?', 'penyulitan', 'enkripsi', 'sulitkan', 'disulitkan'],
  ['authentication', 'pengesahan'],
  ['confidentiality', 'kerahsiaan'],
  ['integrity', 'integriti'],
  ['availability', 'ketersediaan', 'kebolehsediaan'],
  ['accountability', 'akauntabiliti', 'kebertanggungjawaban'],
  ['biometrics', 'biometrics?', 'biometrik'],
  ['permission', 'permissions?', 'kebenaran'],
  ['privilege', 'privileges?', 'keistimewaan'],
  ['auditing', 'audits?', 'pengauditan'],
  ['policy', 'polic(?:y|ies)', 'dasar', 'polisi'],
  ['procedure', 'procedures?', 'prosedur'],
  ['law', 'laws?', 'undang(?: |-)?undang', 'akta'],
  ['regulation', 'regulations?', 'peraturan'],
  ['awareness', 'kesedaran'],
  ['network', 'networks?', 'rangkaian'],
  ['physical', 'fizikal'],
  ['natural disaster', 'bencana alam'],
  ['theft', 'kecurian', 'pencurian'],
  ['classification', 'pengelasan', 'klasifikasi'],
  ['structured', 'berstruktur'],
  ['unstructured', 'tidak struktured', 'tidak structured'],
  ['external', 'luaran'],
  ['internal', 'dalaman'],
  ['passive', 'pasif'],
  ['active', 'aktif'],
  ['insider', 'orang dalam'],
  ['pillar', 'pillars?', 'tonggak'],
  ['type', 'types?', 'jenis(?: |-)?jenis', 'jenis', 'kinds?'],
  ['goal', 'goals?', 'matlamat', 'tujuan'],
  ['tool', 'tools?', 'alatan', 'alat'],
  ['scam', 'scams?', 'scammers?', 'penipuan', 'penipu'],
  ['badge', 'badges?', 'lencana'],
  ['quiz', 'quizz?es', 'kuiz', 'quizz'],
  ['pretest', 'pre test', 'pra ujian'],
  ['posttest', 'post test', 'pasca ujian'],
  ['presurvey', 'pre surveys?', 'tinjauan pra', 'pra tinjauan'],
  ['postsurvey', 'post surveys?', 'tinjauan pasca', 'pasca tinjauan'],
  ['survey', 'surveys?', 'tinjauan', 'soal selidik'],
  ['test', 'tests?', 'ujian', 'exams?', 'peperiksaan'],
  ['lab', 'labs?', 'makmal'],
  ['game', 'games?', 'permainan'],
  ['simulation', 'simulations?', 'simulasi', '3d'],
  ['simulator', 'simulators?'],
  ['note', 'notes?', 'nota'],
  ['chapter', 'chapters?', 'bab', 'chap', 'topik', 'topics?'],
  ['class', 'class(?:es)?', 'kelas'],
  ['lecturer', 'lecturers?', 'pensyarah', 'teachers?', 'cikgu'],
  ['student', 'students?', 'pelajar', 'murid'],
  ['administrator', 'admins?', 'pentadbir'],
  ['homework', 'home ?works?', 'kerja rumah', 'tugasan rumah'],
  ['leaderboard', 'papan (?:pendahulu|kedudukan|markah)', 'ranking', 'kedudukan'],
  ['language', 'languages?', 'bahasa'],
  ['sound', 'sounds?', 'bunyi'],
  ['background', 'latar(?: belakang)?'],
  ['profile', 'profiles?', 'profil'],
  ['report', 'reports?', 'laporan'],
  ['login', 'log ?in', 'log masuk', 'sign in'],
  ['logout', 'log ?out', 'log keluar', 'sign out'],
  ['register', 'registration', 'sign up', 'daftar', 'pendaftaran', 'mendaftar'],
  ['forgot', 'forget', 'lupa'],
  ['change', 'tukar', 'ubah', 'menukar'],
  ['locked', 'terkunci', 'berkunci', 'kunci'],
  ['again', 'semula', 'sekali lagi'],
  ['score', 'scores?', 'markah', 'skor'],
  ['example', 'examples?', 'contoh(?: |-)?contoh', 'contoh', 'cth'],
  ['difference', 'differences?', 'different', 'compare', 'beza(?:nya)?', 'perbezaan', 'bandingkan', 'vs', 'versus'],
  ['protect', 'protection', 'protecting', 'lindungi', 'melindungi', 'perlindungan', 'elak', 'elakkan', 'mengelak', 'avoid', 'prevent', 'cegah', 'mencegah'],
]
const RULES = SAME.map(([word, ...others]) => [new RegExp(`(?<= )(?:${others.join('|')})(?= )`, 'g'), word])

// Words that say nothing about the topic.
const EMPTY = new Set(`a an the is are was were be been do does did can could will would should may i me my we our you your he she it its they them this that these those
what whats which who whom whose when where why how much many of in on at to from for with by as and or if so than then there here about into over please pls tell explain describe
define definition mean means meaning give show want need know get find help understand learn some any all more most very just also like use used using
apa apakah apa2 itu ini ni tu yang yg adalah ialah ada dan atau dgn dengan di ke dari daripada pada untuk utk dalam dlm oleh kepada bagi jika kalau kalo bila bilakah mana manakah siapa siapakah
kenapa mengapa knp knpa npe bagaimana bagaimanakah macam mcm cmna cmne cmni camna camne camner gimana boleh blh bole nak nk hendak mahu perlu kena saya sy aku ku awak kau anda kamu kami kita dia mereka
tolong tlg sila terang terangkan jelaskan jelas nyatakan senaraikan beri bagi berikan bagitau beritahu tunjuk tunjukkan maksud maksudnya erti makna definisi tentang pasal berkenaan mengenai
kat kt je jer sahaja saja lah la ke kah tak x xde tiada tidak bukan jgn jangan lagi lg juga jugak sudah dah telah akan sedang satu sebuah seorang semua setiap banyak bnyk cara buat byte hai hi hello hey ok okay
nya punya punyer eh ye ya yes no not don dont cuba nampak tengok guna gunakan menggunakan faham fahami belajar tahu tau cari isi ape jawab menjawab langkah langkahnya step steps fungsi function website web laman sistem system between antara dapat dpt dapatkan`.split(/\s+/))

const plain = (text) => ` ${text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/(\p{L})2(?=\P{L}|$)/gu, '$1').replace(/[^\p{L}\p{N}.]+/gu, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim()} `

const stem = (word) => {
  const base = word.length > 5 ? word.replace(/nya$/, '') : word
  if (base.length > 4 && base.endsWith('ies')) return `${base.slice(0, -3)}y`
  return base.length > 3 && /[^siu]s$/.test(base) ? base.slice(0, -1) : base
}

export function joinSame(text) {
  return RULES.reduce((now, [pattern, word]) => now.replace(pattern, word), plain(text))
}

export const wordsOf = (text) => joinSame(text).split(' ').filter((word) => word && !EMPTY.has(word)).map(stem)

// One wrong letter in a word of six letters or more, or two in a longer one. The first letter must be right.
export function isClose(a, b) {
  const most = Math.min(a.length, b.length) >= 8 ? 2 : 1
  if (Math.min(a.length, b.length) < 6 || a[0] !== b[0] || Math.abs(a.length - b.length) > most) return false
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length] <= most
}
