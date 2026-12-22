import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import LabRoom from './LabRoom'
import { modeOf, simError, toolOf } from './simTools'
import { SIMULATORS } from './simWorkspaces'
import './Sims.css'

// A lab as the lecturer sees it: the same simulator, with all tasks and answers.
export default function SimPreview() {
  const { labId } = useParams()
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    Promise.all([
      supabase
        .from('sim_labs')
        .select('*, sim_tasks(task_number, title, instruction, hint)')
        .eq('id', labId)
        .order('task_number', { referencedTable: 'sim_tasks' })
        .maybeSingle(),
      supabase.rpc('sim_answer_key', { p_lab: labId }),
    ]).then(([lab, key]) => { if (mounted) setData({ error: lab.error || key.error, lab: lab.data, key: key.data }) })
    return () => { mounted = false }
  }, [labId])

  return (
    <>
      <Link className="student-back" to={`/${profile.role}/simulators`}>← Back to Tool Simulator</Link>
      {!data && <p>Loading lab...</p>}
      {data?.error && <div className="class-message error" role="alert">{simError(data.error)}</div>}
      {data && !data.error && !data.lab && <p>This lab was not found.</p>}
      {data && !data.error && data.lab && (
        <LabRoom
          eyebrow={`PREVIEW · ${toolOf(data.lab.tool).name.toUpperCase()} · ${modeOf(data.lab.mode).name.toUpperCase()} · LAB ${data.lab.lab_number}`}
          lab={data.lab}
          tasks={data.lab.sim_tasks}
          solved={{}}
          answers={data.key}
          Workspace={SIMULATORS[data.lab.tool]}
        />
      )}
    </>
  )
}
