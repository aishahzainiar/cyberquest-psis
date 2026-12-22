// Inactive classes are offered only when already ticked.
export default function ClassCheckboxes({ classes, selected, onChange }) {
  const options = classes.filter((item) => item.is_active || selected.includes(item.id))

  function toggle(classId) {
    onChange(selected.includes(classId)
      ? selected.filter((id) => id !== classId)
      : [...selected, classId])
  }

  return (
    <fieldset className="class-options">
      <legend>Classes</legend>
      {options.length === 0 && <p className="class-empty">No active classes.</p>}
      {options.map((item) => (
        <label className="class-check" key={item.id}>
          <input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} />
          {item.class_name}{!item.is_active && ' (inactive)'}
        </label>
      ))}
    </fieldset>
  )
}
