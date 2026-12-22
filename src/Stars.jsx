// The stars of one level, from 1 to 3.
export default function Stars({ count }) {
  return <span className="game-stars" role="img" aria-label={`${count} of 3 stars`}>{'★'.repeat(count)}<i>{'★'.repeat(3 - count)}</i></span>
}
