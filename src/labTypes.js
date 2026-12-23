import { AccessTable, MailDesk, RiskRegister, SettingsPanel, SortBoard, StepSorter } from './LabDesks'
import { Terminal, CipherBench, Firewall, LogViewer } from './LabWorkspaces'

export const WORKSPACES = {
  terminal: Terminal, cipher: CipherBench, firewall: Firewall, logs: LogViewer,
  access: AccessTable, board: SortBoard, mail: MailDesk, settings: SettingsPanel, steps: StepSorter, risk: RiskRegister,
}
