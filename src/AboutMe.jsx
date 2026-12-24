import { GENDER } from './lib/reports'

// Gender and age: in My Profile and in the window after the first login.
export default function AboutMe({ value, onChange }) {
  return (
    <>
      <fieldset className="about-gender">
        <legend>Gender</legend>
        {Object.entries(GENDER).map(([id, name]) => (
          <label key={id}>
            <input type="radio" name="gender" value={id} checked={value.gender === id} onChange={() => onChange({ ...value, gender: id })} required />
            {name}
          </label>
        ))}
      </fieldset>
      <label htmlFor="about-age">Age</label>
      <input id="about-age" type="number" inputMode="numeric" min={10} max={100} step={1} value={value.age}
        onChange={(e) => onChange({ ...value, age: e.target.value })} required />
    </>
  )
}
