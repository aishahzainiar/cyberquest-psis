import { useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { GAMES } from './games'
import GameShell from './GameShell'
import CyberLevel from './CyberLevel'

export default function CyberGame() {
  const { gamePath } = useParams()
  const game = GAMES.find((item) => item.path === gamePath)
  if (!game) return <p>This game does not exist.</p>

  async function startGame() {
    const { data, error } = await supabase.rpc('start_cyber_game', { p_game: game.id })
    return error ? { error } : { id: data.play_id, levels: data.levels }
  }

  return <GameShell key={game.id} game={game} onStart={startGame} Level={GameLevel} />
}

function GameLevel({ playId, ...props }) {
  const send = (answer) => supabase.rpc('answer_cyber_game', { p_play_id: playId, p_level: props.number + 1, p_answer: answer })
  return <CyberLevel {...props} onSend={send} />
}
