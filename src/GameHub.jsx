import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { pictureUrl } from './noteArt'
import { fetchBestStars } from './lib/gameScores'
import ChapterGroups from './ChapterGroups'
import { ALL_GAMES } from './games'
import './App.css'
import './Student.css'
import './Games.css'

export default function GameHub() {
  const { profile } = useOutletContext()
  const [best, setBest] = useState({})

  useEffect(() => {
    let mounted = true
    fetchBestStars(profile.id).then((stars) => { if (mounted) setBest(stars) })
    return () => { mounted = false }
  }, [profile.id])

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>Cyber Games 🎮</h1>
          <p>{ALL_GAMES.length} worlds, {ALL_GAMES.length} skills. Every star of your best game gives 2 XP!</p>
        </div>
      </header>

      <ChapterGroups items={ALL_GAMES}>
        {(game) => (
          <article className="topic-card" key={game.id}>
            <div className={`topic-art ${game.color}`}>
              <span className="topic-number">{game.subtopic}</span>
              {game.is3d && <span className="game-3d">{['comet', 'justice', 'tricks', 'radar'].includes(game.id) ? '3D + AR' : '3D'}</span>}
              <img className="topic-hero" src={pictureUrl(game.picture)} alt="" />
            </div>
            <div className="topic-info">
              <h3>{game.title}</h3>
              <p className="game-tagline">{game.tagline}</p>
              <p className="game-best">{best[game.id] ? `🏆 Best ${best[game.id]} of ${game.levels * 3} stars` : `⭐ Win up to ${game.levels * 3} stars`}</p>
              <Link className="topic-btn" to={`/student/games/${game.path}`}>{best[game.id] ? 'Play Again →' : 'Play Now →'}</Link>
            </div>
          </article>
        )}
      </ChapterGroups>
    </>
  )
}
