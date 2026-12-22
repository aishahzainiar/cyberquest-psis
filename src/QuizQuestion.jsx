/** @jsxImportSource react */
// A text here can start with a letter or a number, so t() translates the rest of it.
import { useId } from 'react'
import { t } from './lang'

function Choices({ options, value, onChange }) {
  const name = useId()
  return (
    <div className="quiz-choices">
      {options.map((option) => (
        <label key={String(option.value)} className={option.value === value ? 'chosen' : ''}>
          <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} />
          {option.text}
        </label>
      ))}
    </div>
  )
}

// Used for matching and sorting: every row gets one choice from a list.
function RowPicker({ rows, options, value, onChange }) {
  return (
    <div className="quiz-rows">
      {rows.map((row) => (
        <label key={row.id}>
          <span>{t(row.text)}</span>
          <select value={value[row.id] ?? ''} onChange={(e) => onChange({ ...value, [row.id]: e.target.value })}>
            <option value="" disabled>{t('Choose...')}</option>
            {options.map((option) => <option key={option.id} value={option.id}>{t(option.text)}</option>)}
          </select>
        </label>
      ))}
    </div>
  )
}

function Sorter({ items, order, onChange }) {
  function move(index, step) {
    const next = [...order]
    ;[next[index], next[index + step]] = [next[index + step], next[index]]
    onChange(next)
  }

  return (
    <ol className="quiz-order">
      {order.map((id, index) => {
        const { text } = items.find((item) => item.id === id)
        return (
          <li key={id}>
            <span>{index + 1}. {t(text)}</span>
            <button type="button" aria-label={t(`Move up: ${text}`)} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
            <button type="button" aria-label={t(`Move down: ${text}`)} disabled={index === order.length - 1} onClick={() => move(index, 1)}>↓</button>
          </li>
        )
      })}
    </ol>
  )
}

const HINTS = {
  matching: 'Choose the correct match for each item.',
  drag_drop: 'Choose the correct group for each item.',
  arrange_order: 'Use the arrows to put the items in order.',
  fill_blank: 'Type the missing word.',
}

export default function QuizQuestion({ question, answer, onAnswer }) {
  const { question_type: type, question_data: data } = question

  return (
    <>
      {data.scenario && <p className="quiz-scenario">{t(data.scenario)}</p>}
      <h2>{t(question.question_text)}</h2>
      {HINTS[type] && <p className="student-status">{t(HINTS[type])}</p>}

      {(type === 'mcq' || type === 'scenario_mcq') && (
        <Choices
          options={data.options.map((option) => ({ value: option.id, text: `${option.id}. ${t(option.text)}` }))}
          value={answer?.option}
          onChange={(option) => onAnswer({ option })}
        />
      )}
      {type === 'true_false' && (
        <Choices
          options={[{ value: true, text: t('True') }, { value: false, text: t('False') }]}
          value={answer?.value}
          onChange={(value) => onAnswer({ value })}
        />
      )}
      {type === 'fill_blank' && (
        <input
          className="quiz-blank"
          aria-label={t('Your answer')}
          autoComplete="off"
          maxLength={100}
          value={answer?.text ?? ''}
          onChange={(e) => onAnswer({ text: e.target.value })}
        />
      )}
      {type === 'matching' && (
        <RowPicker rows={data.left} options={data.right} value={answer?.pairs ?? {}} onChange={(pairs) => onAnswer({ pairs })} />
      )}
      {type === 'drag_drop' && (
        <RowPicker rows={data.items} options={data.categories} value={answer?.placement ?? {}} onChange={(placement) => onAnswer({ placement })} />
      )}
      {type === 'arrange_order' && (
        <Sorter items={data.items} order={answer?.order ?? data.items.map((item) => item.id)} onChange={(order) => onAnswer({ order })} />
      )}
    </>
  )
}
