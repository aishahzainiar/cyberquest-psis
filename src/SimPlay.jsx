import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import AttemptStart from './AttemptStart'
import LabRoom from './LabRoom'
import RewardNotice from './RewardNotice'
import { modeOf, simError, toolOf } from './simTools'
import { SIMULATORS } from './simWorkspaces'
import './Sims.css'

async function fetchLab(labId, studentId) {
  const [lab, answers] = await Promise.all([
    supabase
      .from('sim_labs')
      .select('*, sim_tasks(task_number, title, instruction, hint, check_keys)')
      .eq('id', labId)
      .order('task_number', { referencedTable: 'sim_tasks' })
      .maybeSingle(),
    supabase.from('sim_answers').select('task_number, given, feedback').eq('student_id', studentId).eq('lab_id', labId),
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
  if (data.error) return <div className="student-error" role="alert">{simError(data.error)}</div>
  if (!data.lab) return <p>🔒 This lab is not open for your class. Ask your lecturer.</p>

  const { lab, solved } = data
  return (
    <>
      <AttemptStart kind="sims" item={lab.id} />
      <LabRoom
        eyebrow={`${toolOf(lab.tool).name.toUpperCase()} SIMULATOR · ${modeOf(lab.mode).name.toUpperCase()} · LAB ${lab.lab_number}`}
        lab={lab}
        tasks={lab.sim_tasks}
        solved={solved}
        Workspace={SIMULATORS[lab.tool]}
        onCheck={(task, answer) => supabase.rpc('answer_sim_task', { p_lab: lab.id, p_task: task, p_answer: answer })}
        onSolved={(row) => setData({ lab, solved: { ...solved, [row.task_number]: row } })}
        onError={simError}
      >
        <h2>🏆 Lab completed!</h2>
        <p>Great work, Cyber Hero! You can keep practising in the simulator.</p>
        <RewardNotice studentId={profile.id} eventKey={`sim:${lab.id}:${profile.id}`} />
        <Link className="primary-btn" to="/student/simulators">More Simulator Labs</Link>
      </LabRoom>
    </>
  )
}

export default function SimPlay() {
  const { labId } = useParams()
  return (
    <>
      <Link className="student-back" to="/student/simulators">← Back to Tool Simulator</Link>
      <Lab key={labId} labId={labId} />
    </>
  )
}
