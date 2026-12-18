// Creating a project: the form's answers become flags, and the engine decides everything else.
import { assetsFor, requireAssets } from '../../../engine/src/assets.ts'
import {
  type CompanyRules,
  companyAt,
  defaultCompany,
  listingStep,
  presetsOf,
  readPreset,
  refuseOtherVersion,
} from '../../../engine/src/company.ts'
import { templatesOf } from '../../../engine/src/compose.ts'
import { requireTools } from '../../../engine/src/doctor.ts'
import { generate } from '../../../engine/src/generate.ts'
import {
  ADOPTION_PROMPT,
  adopt,
  detect,
  parseInitArgs,
  resolveAdoption,
} from '../../../engine/src/init.ts'
import { applyPreset, parseNewArgs, resolveAnswers } from '../../../engine/src/questions.ts'
import type {
  AdoptProject,
  AdoptResult,
  CompanyChoice,
  CreateResult,
  DetectResult,
  NewProject,
  Preset,
} from '../shared/ipc.ts'
import { newFlags } from '../shared/questions.ts'
import { failure } from './failure.ts'
import type { Projects } from './projects.ts'

/**
 * `lore new` through the engine, with the flags the CLI would get, so both read the form's answers alike. The log is
 * what a terminal would have shown: the output of git, pnpm and the formatter.
 * A project that was created is added to the list straight away, with no folder for the user to find again.
 */
export async function createProject(
  input: NewProject,
  projects: Projects,
  { onLog, home }: { onLog?: (chunk: string) => void; home?: string } = {},
): Promise<CreateResult> {
  // Only the flags of questions the engine asks: it refuses `--mcp`, `--email` or `--social` for types without them.
  const { flags } = parseNewArgs([input.name, ...newFlags(input)])
  let company: CompanyRules | undefined

  try {
    await requireTools(['git', 'pnpm'])

    // The company's rules at the commit the form showed, as `lore new --company-revision` takes them.
    if (input.company !== undefined) {
      company = await companyAt({ ...input.company, home })
      refuseOtherVersion(company)
    }

    const { target, warnings, ...answers } = await resolveAnswers(flags, undefined, input.parent)
    const assets = requireAssets(assetsFor())

    await generate({
      templates: templatesOf(assets.templates, company),
      knowledge: company ?? assets.knowledge,
      target,
      answers: {
        ...answers,
        ...(input.company === undefined
          ? {}
          : { company: { repository: input.company.address, revision: input.company.revision } }),
      },
      install: true,
      childOutput: onLog ?? 'stderr',
    })

    // The company lists its projects by pull request, which only a person can open.
    const listing =
      company === undefined ? [] : [`Then, ${listingStep(company.config.company, answers.name)}.`]

    return { ok: true, project: projects.add(target), warnings: [...warnings, ...listing] }
  } catch (problem) {
    return failure('new', problem)
  } finally {
    await company?.release()
  }
}

/**
 * The company a new project would follow, as `lore new` finds it: the default one, fetched now, or the clone Lore has
 * when the fetch fails. Its presets come with it, read as they are; `lore new` judges them when a project is made.
 */
export async function companyForNew(home?: string): Promise<CompanyChoice> {
  const address = await defaultCompany(home)

  if (address === undefined) {
    return { state: 'none' }
  }

  try {
    const company = await companyAt({ address, home })

    try {
      refuseOtherVersion(company)

      const { presets, refused } = await presetsIn(company.root)
      const warnings = [...(company.warning === undefined ? [] : [company.warning]), ...refused]

      return {
        state: 'ready',
        name: company.config.company,
        address,
        revision: company.revision,
        warnings,
        presets,
      }
    } finally {
      await company.release()
    }
  } catch (problem) {
    const { code, message } = failure('new', problem)
    return { state: 'failed', code, message }
  }
}

/** `lore init --detect` through the engine: what it finds in a folder, with nothing written. */
export function detectProject(path: string): DetectResult {
  try {
    return { ok: true, detected: detect(path) }
  } catch (problem) {
    return failure('init', problem)
  }
}

/**
 * `lore init` through the engine, with every flag the form answered, `lore new`'s, and the project added to the
 * list. The engine places each app where it found the app of that name, so the form sends names and types only.
 */
export async function adoptProject(input: AdoptProject, projects: Projects): Promise<AdoptResult> {
  try {
    const { flags } = parseInitArgs(newFlags(input))
    const adoption = await resolveAdoption(input.path, flags, undefined)

    await adopt(requireAssets(assetsFor()).knowledge, input.path, adoption)

    return {
      ok: true,
      project: projects.add(input.path),
      warnings: adoption.warnings,
      prompt: ADOPTION_PROMPT,
    }
  } catch (problem) {
    return failure('init', problem)
  }
}

/** The prompt for an adopted project, which the Desktop shows as it is, in the engine's one language. */
export function adoptionPrompt(): string {
  return ADOPTION_PROMPT
}

/** A company's presets, read as they are, and why each one `lore new` would refuse is left out. */
export async function presetsIn(root: string): Promise<{ presets: Preset[]; refused: string[] }> {
  const presets: Preset[] = []
  const refused: string[] = []

  for (const name of await presetsOf(root)) {
    try {
      const values = await readPreset(root, name)
      // What `lore new` would refuse is refused here too, so the form never offers it.
      applyPreset(parseNewArgs([]).flags, values, name)
      presets.push({ name, values: values as Preset['values'] })
    } catch (problem) {
      refused.push((problem as Error).message)
    }
  }

  return { presets, refused }
}
