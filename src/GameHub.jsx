import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { fetchBestStars } from './lib/gameScores'
import ChapterDoors, { ChapterTile } from './ChapterDoors'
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

  function progress(games) {
    const won = games.reduce((sum, { id }) => sum + (best[id] ?? 0), 0)
    const all = games.reduce((sum, { levels }) => sum + levels * 3, 0)
    return { text: `⭐ ${won} of ${all} stars`, part: won / all }
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">{profile.role.toUpperCase()} PORTAL</span>
          <h1>Cyber Games 🎮</h1>
          <p>{ALL_GAMES.length} worlds, {ALL_GAMES.length} skills. Every star of your best game gives 2 XP!</p>
        </div>
      </header>

      <ChapterDoors place="games" items={ALL_GAMES} status={progress}>
        {(game) => (
          <ChapterTile
            key={game.id} {...game} to={`/student/games/${game.path}`}
            badge={game.is3d ? (['comet', 'justice', 'tricks', 'radar'].includes(game.id) ? '3D + AR' : '3D') : undefined}
            facts={[best[game.id] ? `🏆 Best ${best[game.id]} of ${game.levels * 3} stars` : `⭐ Win up to ${game.levels * 3} stars`]}
            action={best[game.id] ? 'Play Again →' : 'Play Now →'}
          />
        )}
      </ChapterDoors>
    </>
  )
}
