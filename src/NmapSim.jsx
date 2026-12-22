/** @jsxImportSource react */
// This tool stays in English, like the real one.
import { Terminal } from './LabWorkspaces'
import { createNmap } from './lib/nmap'

export default function NmapSim({ world, onState }) {
  return (
    <>
      <p className="sim-status">You may scan only this practice network: <strong>{world.network}</strong></p>
      <Terminal world={world} onState={onState} create={createNmap} tip="Nmap practice simulator. Type help to see the options." />
    </>
  )
}
