import { supabase } from './lib/supabase'
import { makeLevels } from './lib/beam'
import { SUMMIT } from './games'
import GameShell from './GameShell'
import SummitLevel from './SummitLevel'

async function startGame() {
  const { data, error } = await supabase.rpc('start_summit_game')
  return error ? { error } : { id: data.game_id, levels: makeLevels(data.messages) }
}

export default function SignalSummit() {
  return <GameShell game={SUMMIT} onStart={startGame} Level={GameLevel} />
}

function GameLevel({ playId, ...props }) {
  const send = (person) => supabase.rpc('send_summit_message', { p_game_id: playId, p_level: props.number + 1, p_person: person })
  return <SummitLevel {...props} onSend={send} />
}
