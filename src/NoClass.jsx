import { Link } from 'react-router-dom'
import './App.css'
import './Student.css'

// Shown in place of a chapter while the student has no open class.
export default function NoClass() {
  return (
    <section className="student-note step-gate">
      <h1>🏫 Open your class first</h1>
      <p>You learn inside a class. Join one with the code from your lecturer, or open one of your classes.</p>
      <Link className="primary-btn" to="/student">Go to My Dashboard</Link>
    </section>
  )
}
