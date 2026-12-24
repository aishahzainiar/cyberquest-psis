export const KINDS = {
  wall: { name: 'Wall', about: 'Notes stand freely next to each other.' },
  group: { name: 'Columns', about: 'Notes stand in columns that you name.' },
  timeline: { name: 'Timeline', about: 'Notes hang on a line, step by step.' },
}

export const THEMES = { space: 'Space', ocean: 'Ocean', forest: 'Forest', sunset: 'Sunset', candy: 'Candy', party: 'Party' }

export const COLORS = ['yellow', 'pink', 'cyan', 'mint', 'purple']

export const STICKERS = ['💡', '⭐', '🎯', '🔥', '💪', '🚀', '🏆', '💎', '🛡️', '🔒', '🎉', '👀']

// The columns are only a start: the lecturer can change everything.
export const TEMPLATES = [
  { icon: '📝', title: 'Lesson Reflection', kind: 'group', theme: 'space', columns: ['What I learned', 'What was difficult', 'What I want to ask'] },
  { icon: '💬', title: 'Share Your Thoughts', kind: 'wall', theme: 'ocean' },
  { icon: '🎨', title: 'Student Showcase', kind: 'wall', theme: 'candy' },
  { icon: '🎒', title: 'New Semester Introductions', kind: 'wall', theme: 'forest' },
  { icon: '📣', title: 'Class Bulletin Board', kind: 'wall', theme: 'space', students_post: false },
  { icon: '⚖️', title: 'Debate', kind: 'group', theme: 'sunset', columns: ['Agree', 'Disagree'] },
  { icon: '✅', title: 'Understanding Check', kind: 'group', theme: 'forest', columns: ['🟢 I understand', '🟡 Almost', '🔴 I need help'], show_names: false },
  { icon: '🧠', title: 'KWL Chart', kind: 'group', theme: 'ocean', columns: ['What I know', 'What I want to know', 'What I learned'] },
  { icon: '⭐', title: 'Compliment Board', kind: 'wall', theme: 'party' },
  { icon: '🎉', title: 'Birthday Board', kind: 'wall', theme: 'party' },
]

export const EMPTY_BOARDS = {
  wall: { icon: '📍', title: '', kind: 'wall', theme: 'space' },
  group: { icon: '🗂️', title: '', kind: 'group', theme: 'ocean', columns: ['Column 1', 'Column 2', 'Column 3'] },
  timeline: { icon: '📅', title: '', kind: 'timeline', theme: 'sunset', columns: ['Step 1', 'Step 2', 'Step 3'] },
}

export const newColumn = (name = '') => ({ id: Math.random().toString(36).slice(2, 10) || 'a', name })
