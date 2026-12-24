import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { fetchJourney } from './lib/journey'
import Activities from './Activities'
import HeroGuide from './HeroGuide'
import HomeLink from './HomeLink'
import NoClass from './NoClass'
import MissionPlay from './MissionPlay'
import { TopicSteps } from './TopicSteps'
import './App.css'
import './Student.css'

function useChapter(number) {
  const { profile } = useOutletContext()
  const [data, setData] = useState(null)
  useEffect(() => {
    let mounted = true
    fetchJourney(profile).then((result) => { if (mounted) setData(result) })
    return () => { mounted = false }
  }, [profile])

  const chapter = data?.topics?.find((topic) => topic.topic_number === Number(number))
  let message = null
  if (!data) message = <p>Loading the chapter...</p>
  else if (data.error) message = <div className="student-error" role="alert">Could not load this chapter: {data.error.message}</div>
  else if (data.noClass) message = <NoClass />
  else if (!chapter) message = <p>This chapter was not found.</p>
  return { chapter, message }
}

// A chapter with its subtopics, case study and quiz.
export default function ChapterPage() {
  const { topicNumber } = useParams()
  const { chapter, message } = useChapter(topicNumber)

  return (
    <>
      <HomeLink className="student-back" before="← Back to" />
      {message ?? (
        <>
          <header className="admin-header">
            <div>
              <span className="admin-eyebrow">CHAPTER {chapter.topic_number}</span>
              <h1>{chapter.title}</h1>
              {chapter.description && <p>{chapter.description}</p>}
            </div>
          </header>
          {chapter.steps.length === 0 && <p>Notes for this chapter are coming soon.</p>}
          <HeroGuide chapter={chapter} />
          <div className="chapter-steps">
            <TopicSteps topic={chapter} />
            {chapter.next && <Link className="primary-btn" to={chapter.next.path}>{chapter.next.icon} {chapter.next.action}</Link>}
          </div>
          <Activities chapter={chapter.topic_number} />
        </>
      )}
    </>
  )
}

// The case study (mission) of a chapter, for the link in the menu.
export function ChapterMission() {
  const { topicNumber } = useParams()
  const { chapter, message } = useChapter(topicNumber)
  const missions = chapter?.steps.filter((step) => step.kind === 'mission') ?? []
  const [chosen, setChosen] = useState(null)
  const mission = chosen ?? (missions.find((step) => !step.done) ?? missions[0])?.id

  // Kept, so that a finished mission does not change into the next one.
  if (mission && !chosen) setChosen(mission)
  if (message) return message
  if (!mission) return <p>The case study of this chapter is coming soon.</p>
  return <MissionPlay key={mission} id={mission} />
}
