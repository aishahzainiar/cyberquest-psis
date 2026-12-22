import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { topicCards } from './topicCards'
import './App.css'
import './Student.css'

async function fetchMissions(studentId) {
  const [missions, answers] = await Promise.all([
    supabase
      .from('missions')
      .select('id, title, description, xp_reward, topics!inner(topic_number, title), mission_steps(id)')
      .eq('is_active', true)
      .eq('topics.is_active', true),
    supabase.from('mission_answers').select('step_id').eq('student_id', studentId),
  ])
  const error = missions.error || answers.error
  if (error) return { error }

  const solved = new Set(answers.data.map((row) => row.step_id))
  return {
    missions: missions.data
      .filter((mission) => mission.mission_steps.length > 0)
      .map((mission) => ({
        ...mission,
        solved: mission.mission_steps.filter((step) => solved.has(step.id)).length,
      }))
      .sort((a, b) => a.topics.topic_number - b.topics.topic_number),
  }
}

function missionState({ solved, mission_steps: steps }) {
  if (solved === steps.length) return { status: '✅ Mission completed', button: 'Review Mission →' }
  if (solved > 0) return { status: `${solved} of ${steps.length} decisions made`, button: 'Continue Mission →' }
  return { status: `${steps.length} decisions`, button: 'Start Mission →' }
}

export default function MissionHub() {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchMissions(profile.id).then((result) => {
      if (mounted) setData(result)
    })
    return () => { mounted = false }
  }, [profile.id])

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">STUDENT PORTAL</span>
          <h1>Cyber Missions 🚀</h1>
          <p>Step into the story, make the right decisions and earn XP.</p>
        </div>
      </header>

      {!data && <p>Loading missions...</p>}
      {data?.error && <div className="student-error" role="alert">Could not load missions: {data.error.message}</div>}
      {data?.missions?.length === 0 && <p>Missions are coming soon.</p>}

      {data?.missions && (
        <div className="topic-grid student-topics">
          {data.missions.map((mission) => {
            const number = mission.topics.topic_number
            const card = topicCards.find((item) => item.number === number)
            const { status, button } = missionState(mission)
            return (
              <article className="topic-card" key={mission.id}>
                <div className={`topic-art ${card?.color ?? 'purple'}`}>
                  <span className="topic-number">{String(number).padStart(2, '0')}</span>
                  <span className="topic-icon">{card?.icon ?? '🚀'}</span>
                </div>
                <div className="topic-info">
                  <span className="topic-label">{mission.topics.title}</span>
                  <h3>{mission.title}</h3>
                  <p className="student-status">{status} · ⭐ {mission.xp_reward} XP</p>
                  <Link className="topic-btn" to={`/student/missions/${mission.id}`}>{button}</Link>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
