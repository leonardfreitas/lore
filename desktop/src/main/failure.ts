// What the engine throws, as the Desktop returns it: the code and message the CLI's envelope would carry.
import { errorEnvelope } from '../../../engine/src/output.ts'

export function failure(
  command: string,
  problem: unknown,
): { ok: false; code: string; message: string } {
  const envelope = errorEnvelope(command, problem)

  if (envelope.ok) throw problem

  return { ok: false, code: envelope.error.code, message: envelope.error.message }
}
