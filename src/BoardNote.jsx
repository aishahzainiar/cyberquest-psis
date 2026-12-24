import Avatar from './Avatar'
import { playerName } from './classThemes'
import { pictureUrl } from './noteArt'

// One note on a board. manage: the owner of the board may delete every note.
export default function BoardNote({ note, manage, onLike, onEdit, onDelete }) {
  const hidden = !('username' in note) // the lecturer has hidden the names
  return (
    <article className={`board-note note-${note.color}`}>
      {note.sticker && pictureUrl(note.sticker) && <img className="note-sticker" src={pictureUrl(note.sticker)} alt="" />}
      {note.title && <h3 translate="no">{note.title}</h3>}
      {note.body && <p translate="no">{note.body}</p>}
      {note.link && <a href={note.link} target="_blank" rel="noopener noreferrer nofollow" translate="no">🔗 {note.link.replace(/^https?:\/\/(www\.)?/i, '')}</a>}
      <div className="note-foot">
        <span className="note-author">
          {!hidden && <Avatar picture={note.avatar} color={note.avatar_color} outfit={note.outfit} size={26} />}
          {hidden ? <small>{note.mine ? 'You' : 'Secret Hero'}</small>
            : note.full_name ? <small translate="no">{note.by_staff ? '👩‍🏫 ' : ''}{note.full_name}</small>
              : <small>{playerName(note.username)}</small>}
        </span>
        <button type="button" aria-pressed={note.liked} aria-label={`Like · ${note.likes}`} onClick={onLike}>{note.liked ? '❤️' : '🤍'} {note.likes}</button>
        {note.mine && <button type="button" aria-label="Edit" title="Edit" onClick={onEdit}>✏️</button>}
        {(note.mine || manage) && <button type="button" aria-label="Delete" title="Delete" onClick={onDelete}>🗑️</button>}
      </div>
    </article>
  )
}
