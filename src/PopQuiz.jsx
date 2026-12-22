import { pictureUrl } from './noteArt'

// A practice question between slides. Students try until they get it right.
export default function PopQuiz({ quiz, picked, onPick }) {
  const last = picked.at(-1)
  const solved = last === quiz.correct_option
  const feedback = quiz.options.find((option) => option.id === last)?.feedback

  function optionClass(id) {
    if (!picked.includes(id)) return ''
    return id === quiz.correct_option ? 'right' : 'wrong'
  }

  return (
    <section className="note-slide pop-quiz">
      <img className="pop-picture" src={pictureUrl(solved ? '🎉' : '⚡')} alt="" />
      <span className="pop-label">POP QUIZ</span>
      <h2 tabIndex={-1}>{quiz.question}</h2>
      <div className="mission-options">
        {quiz.options.map((option) => (
          <button
            key={option.id}
            className={optionClass(option.id)}
            disabled={solved || picked.includes(option.id)}
            onClick={() => onPick(option.id)}
          >
            {picked.includes(option.id) && (option.id === quiz.correct_option ? '✅ ' : '❌ ')}{option.text}
          </button>
        ))}
      </div>
      <div role="status">
        {last && (
          <p className={solved ? 'pop-right' : 'mission-hint'}>
            <strong>{solved ? 'Correct!' : 'Not quite.'}</strong> {feedback}{!solved && ' Try another answer.'}
          </p>
        )}
      </div>
    </section>
  )
}
