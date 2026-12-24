/** Everything the app can do, in one list, for the command palette. */
export type Command = { id: string; label: string; hint: string; group: string; run: () => void }

export function filterCommands(commands: Command[], query: string): Command[] {
  const needle = (query ?? '').trim().toLowerCase()
  if (!needle) return commands
  return commands.filter((command) => `${command.label} ${command.hint} ${command.group}`.toLowerCase().includes(needle))
}
