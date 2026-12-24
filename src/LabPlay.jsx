import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { labError } from './lib/labErrors'
import AttemptStart from './AttemptStart'
import LabRoom from './LabRoom'
import RewardNotice from './RewardNotice'
import { WORKSPACES } from './labTypes'

async function fetchLab(labId, studentId) {
  const [lab, answers] = await Promise.all([
    supabase
      .from('cyber_labs')
      .select('*, cyber_lab_tasks(task_number, title, instruction, hint, check_keys)')
      .eq('id', labId)
      .order('task_number', { referencedTable: 'cyber_lab_tasks' })
      .maybeSingle(),
    supabase.from('cyber_lab_answers').select('task_number, given, feedback').eq('student_id', studentId).eq('lab_id', labId),
  ])
  const error = lab.error || answers.error
  if (error) return { error }
  return { lab: lab.data, solved: Object.fromEntries(answers.data.map((row) => [row.task_number, row])) }
}

function Lab({ labId }) {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchLab(labId, profile.id).then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
  }, [labId, profile.id])

  if (!data) return <p>Loading lab...</p>
  if (data.error) return <div className="student-error" role="alert">{labError(data.error)}</div>
  if (!data.lab) return <p>This lab was not found.</p>

  const { lab, solved } = data
  return (
    <>
      <AttemptStart kind="labs" item={lab.id} />
      <LabRoom
        eyebrow={`CYBER LAB · ${lab.subtopic ?? `CHAPTER ${lab.topic_number}`} · ${lab.level.toUpperCase()}`}
        lab={lab}
        tasks={lab.cyber_lab_tasks}
        solved={solved}
        Workspace={WORKSPACES[lab.world.workspace]}
        onCheck={(task, answer) => supabase.rpc('answer_cyber_lab', { p_lab: lab.id, p_task: task, p_answer: answer })}
        onSolved={(row) => setData({ lab, solved: { ...solved, [row.task_number]: row } })}
        onError={labError}
      >
        <h2>🏆 Lab completed!</h2>
        <p>Great work, Cyber Hero! You can keep practising in the workspace.</p>
        <RewardNotice studentId={profile.id} eventKey={`lab:${lab.id}:${profile.id}`} />
        <Link className="primary-btn" to="/student/labs">More Labs</Link>
      </LabRoom>
    </>
  )
}

export default function LabPlay() {
  const { labId } = useParams()
  return (
    <>
      <Link className="student-back" to="/student/labs">← Back to Cyber Labs</Link>
      <Lab key={labId} labId={labId} />
    </>
  )
}
