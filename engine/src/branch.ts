// Writing on a branch of its own, as the person running Lore: what `lore sync` and a proposed decision share.
import { execFileSync, spawnSync } from 'node:child_process'
import { CliError } from './output.ts'

/** How a refusal names what was asked: the command, what it makes, and where an earlier branch came from. */
export type Doing = { command: string; noun: string; earlier: string }

const SYNC: Doing = { command: '`lore sync`', noun: 'the sync', earlier: 'an earlier sync' }

function treeProblem(root: string): 'dirty' | 'not_git' | undefined {
  const result = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' })

  if (result.status !== 0) {
    return 'not_git'
  }

  return result.stdout.trim() === '' ? undefined : 'dirty'
}

/**
 * A commit of its own on a branch of its own, made as the person running Lore: a clean Git repository, a name Git
 * knows them by, and a branch name not taken, or nothing is written.
 */
export function refuseUnfit(root: string, branch: string, doing: Doing = SYNC): void {
  const tree = treeProblem(root)

  if (tree === 'not_git') {
    throw new CliError(
      'not_git',
      `${doing.command} commits what it brings on a branch of its own, and this is not a Git repository. Run \`git init\` and commit first.`,
    )
  }

  if (tree === 'dirty') {
    throw new CliError(
      'dirty_tree',
      `There are uncommitted changes here. Commit or stash them first: ${doing.noun} is a commit of its own, easy to review and to undo.`,
    )
  }

  if (spawnSync('git', ['var', 'GIT_COMMITTER_IDENT'], { cwd: root }).status !== 0) {
    throw new CliError(
      'no_git_identity',
      `Git does not know who you are, and ${doing.noun} commits as you. Set user.name and user.email with \`git config\`.`,
    )
  }

  if (
    spawnSync('git', ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], { cwd: root })
      .status === 0
  ) {
    throw new CliError(
      'branch_exists',
      `The branch ${branch} already exists, from ${doing.earlier}. Merge it or delete it first.`,
    )
  }
}

/** The person's own Git, as opposed to the scratch repositories Lore commits in under a name of its own. */
export function own(args: string[], cwd: string): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
}

export function startBranch(root: string, branch: string): void {
  own(['switch', '--quiet', '--create', branch], root)
}

export function commitAll(root: string, message: string): void {
  own(['add', '--all', '--', '.'], root)
  own(['commit', '--quiet', '--message', message], root)
}
