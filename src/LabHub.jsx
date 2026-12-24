import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { labError } from './lib/labErrors'
import ChapterDoors, { ChapterTile } from './ChapterDoors'
import './App.css'
import './Student.css'
import './Labs.css'

async function fetchLabs(studentId) {
  const [labs, answers] = await Promise.all([
    supabase
      .from('cyber_labs')
      .select('id, subtopic, title, tagline, level, minutes, picture, color, xp_reward, cyber_lab_tasks(task_number)')
      .order('lab_number'),
    supabase.from('cyber_lab_answers').select('lab_id').eq('student_id', studentId),
  ])
  const error = labs.error || answers.error
  if (error) return { error }
  return {
    labs: labs.data.map(({ cyber_lab_tasks: tasks, ...lab }) => ({
      ...lab,
      total: tasks.length,
      solved: answers.data.filter((row) => row.lab_id === lab.id).length,
    })),
  }
}

const isDone = (lab) => lab.total > 0 && lab.solved === lab.total

function progress(labs) {
  const done = labs.filter(isDone).length
  return { text: `${done} of ${labs.length} labs done`, part: done / labs.length }
}

export default function LabHub() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchLabs(profile.id).then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
  }, [profile.id])

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>Cyber Labs 🧪</h1>
          <p>Learn by doing! Use the tools of real security analysts in a safe, pretend network.</p>
        </div>
      </header>

      <p className="lab-rule"><strong>⚖️ Lab rule</strong> Practise here only. Testing a real computer or network without permission is a crime.</p>

      {!data && <p>Loading labs...</p>}
      {data?.error && <div className="student-error" role="alert">{labError(data.error)}</div>}
      {data?.labs?.length === 0 && <p>Labs are coming soon.</p>}

      {data?.labs && (
        <ChapterDoors place="labs" items={data.labs} status={progress}>
          {(lab) => {
            const done = isDone(lab)
            return (
              <ChapterTile
                key={lab.id} {...lab} to={`/student/labs/${lab.id}`} done={done} part={lab.total ? lab.solved / lab.total : 0}
                facts={[lab.level, `${lab.minutes} min`, `${lab.xp_reward} XP`]}
                action={done ? '✓ Open Again' : lab.solved > 0 ? 'Continue Lab →' : 'Start Lab →'}
              />
            )
          }}
        </ChapterDoors>
      )}
    </>
  )
}
