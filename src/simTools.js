// The four tools, in the order of the syllabus (3.6), and the three modes of the Tool Simulator.
export const TOOLS = [
  { id: 'nmap', name: 'Nmap', picture: '📡', color: 'mint', use: 'Find devices, open ports and services.' },
  { id: 'wireshark', name: 'Wireshark', picture: '🦈', color: 'cyan', use: 'Capture and read network packets.' },
  { id: 'autopsy', name: 'Autopsy', picture: '🔎', color: 'pink', use: 'Study a disk and recover digital evidence.' },
  { id: 'ftk', name: 'FTK Imager', picture: '💾', color: 'yellow', use: 'Copy a disk without changing the evidence.' },
]
export const MODES = [
  { id: 'easy', name: 'Easy', icon: '🟢' },
  { id: 'intermediate', name: 'Intermediate', icon: '🟡' },
  { id: 'hard', name: 'Hard', icon: '🔴' },
]
export const toolOf = (id) => TOOLS.find((tool) => tool.id === id)
export const modeOf = (id) => MODES.find((mode) => mode.id === id)

// PGRST202, PGRST205 and 42P01: supabase/simulators.sql has not been run yet.
export const simError = (error) => (['PGRST202', 'PGRST205', '42P01'].includes(error.code)
  ? 'The simulator is not ready yet. Run supabase/simulators.sql, the simulator content and supabase/sim_catalogue.sql first.'
  : error.message)
