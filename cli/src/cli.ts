#!/usr/bin/env node
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import * as prompt from '@clack/prompts'
import { addApp } from '../../engine/src/add.ts'
import { parseTypeEntry } from '../../engine/src/apps.ts'
import { assetsFor, requireAssets } from '../../engine/src/assets.ts'
import {
  checkCompany,
  checkCompanyProjects,
  checkProject,
  checkText,
  companyProjectsText,
} from '../../engine/src/check.ts'
import { cleanText, planClean } from '../../engine/src/clean.ts'
import {
  type CompanyRules,
  companyAt,
  defaultCompany,
  initCompany,
  listingStep,
  presetsOf,
  readCompany,
  readPreset,
  refuseOtherVersion,
  useCompany,
} from '../../engine/src/company.ts'
import { companyVerifiedText, verifyCompany } from '../../engine/src/company-verify.ts'
import { templatesOf } from '../../engine/src/compose.ts'
import { convert, isPrumoProject } from '../../engine/src/convert.ts'
import { findProjectRoot, runDatabase } from '../../engine/src/database.ts'
import { proposeDecision } from '../../engine/src/decide.ts'
import { doctor, doctorText, requireTools } from '../../engine/src/doctor.ts'
import { generate } from '../../engine/src/generate.ts'
import {
  ADOPTION_PROMPT,
  adopt,
  detect,
  parseInitArgs,
  resolveAdoption,
} from '../../engine/src/init.ts'
import { projectProblem } from '../../engine/src/names.ts'
import { CliError, errorEnvelope, writeEnvelope } from '../../engine/src/output.ts'
import { applyPreset, parseNewArgs, resolveAnswers } from '../../engine/src/questions.ts'
import { loreRoot } from '../../engine/src/root.ts'
import { lastSyncPrompt, syncCompany, syncProject } from '../../engine/src/sync.ts'
import { cliVersion } from '../../engine/src/version.ts'
import { initAsker, terminalAsker } from './asker.ts'
import { COMMANDS, findCommand, helpText } from './commands.ts'
import { nextSteps } from './next-steps.ts'
import { runSelfUpdate } from './self-update.ts'

type Result = { data: unknown; text: string; exitCode?: number }

function help(name: string | undefined): Result {
  if (name === undefined) {
    return { data: { commands: COMMANDS }, text: helpText() }
  }

  const command = findCommand(name)

  if (command === undefined) {
    throw new CliError('unknown_command', `Unknown command "${name}". Run \`lore help\`.`)
  }

  return { data: { commands: [command] }, text: helpText(command) }
}

async function runNew(args: string[], json: boolean): Promise<Result> {
  const parsed = parseNewArgs(args)
  const { install, extra, company: chosen } = parsed
  let { flags } = parsed

  if (extra.length > 0) {
    throw new CliError('usage', `Unexpected argument: ${extra.join(' ')}`)
  }

  await requireTools(install ? ['git', 'pnpm'] : ['git'])

  const cwd = process.cwd()
  const interactive = !json && process.stdin.isTTY === true && process.stdout.isTTY === true
  // The company named, or the default one, unless the project is to follow Lore's rules alone.
  const address = chosen.none ? undefined : (chosen.address ?? (await defaultCompany()))
  const company =
    address === undefined
      ? undefined
      : await companyAt({ address, revision: chosen.revision }).catch(unavailable)

  try {
    if (company === undefined && chosen.preset !== undefined) {
      throw new CliError(
        'invalid_input',
        "--preset is a company's, and this project has none: name one with --company.",
      )
    }

    if (company !== undefined) {
      refuseOtherVersion(company)
      const preset = chosen.preset ?? (interactive ? await askPreset(company) : undefined)

      if (preset !== undefined) {
        flags = applyPreset(
          flags,
          await readPreset(company.root, preset).catch((error: unknown) => {
            throw new CliError('invalid_input', messageOf(error))
          }),
          preset,
        )
      }
    }

    const answers = await resolveAnswers(
      flags,
      interactive ? terminalAsker((input) => projectProblem(input, cwd)) : undefined,
      cwd,
    )

    if (!json && answers.architecture === 'monorepo' && answers.apps.length > 1) {
      prompt.log.info(
        `${answers.apps.length} apps make a workspace: apps/ and packages/ under one root.`,
      )
    }

    const { target, ...resolved } = answers
    const warnings = [
      ...resolved.warnings,
      ...(company?.warning === undefined ? [] : [company.warning]),
    ]
    const { warnings: _, ...chosenAnswers } = resolved
    const link =
      company === undefined || address === undefined
        ? undefined
        : { repository: address, revision: company.revision }

    // Without --json a person is reading; with it, the warnings travel in the result instead.
    if (!json) {
      for (const warning of warnings) {
        prompt.log.warn(warning)
      }
    }

    const assets = requireAssets(assetsFor())

    await generate({
      templates: templatesOf(assets.templates, company),
      knowledge: company ?? assets.knowledge,
      target,
      answers: { ...chosenAnswers, ...(link === undefined ? {} : { company: link }) },
      install,
      childOutput: json ? 'stderr' : 'inherit',
    })

    if (!json) {
      prompt.outro(`Created ${answers.name}.`)

      const steps = nextSteps({
        target,
        cwd,
        types: chosenAnswers.types,
        apps: chosenAnswers.apps,
        architecture: chosenAnswers.architecture,
        installed: install,
      })
      // The company lists its projects by pull request, once this one has a Git address of its own.
      const listing =
        company === undefined ? [] : [listingStep(company.config.company, answers.name)]

      process.stdout.write(`Next:\n${[...steps, ...listing].map((step) => `  ${step}\n`).join('')}`)
    }

    return {
      data: {
        ...chosenAnswers,
        ...(link === undefined ? {} : { company: link }),
        target,
        installed: install,
        warnings,
      },
      text: '',
    }
  } finally {
    await company?.release()
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function unavailable(error: unknown): never {
  throw new CliError('company_unavailable', messageOf(error))
}

// Before any other question, so the preset's answers are not asked again.
async function askPreset(company: CompanyRules): Promise<string | undefined> {
  const presets = await presetsOf(company.root)

  if (presets.length === 0) {
    return undefined
  }

  const answer = await prompt.select({
    message: `Start from one of ${company.config.company}'s presets?`,
    options: [
      ...presets.map((preset) => ({ value: preset, label: preset })),
      { value: '', label: 'None: answer every question' },
    ],
  })

  if (prompt.isCancel(answer)) {
    prompt.cancel('Cancelled.')
    process.exit(130)
  }

  return answer === '' ? undefined : answer
}

async function runInit(args: string[], json: boolean): Promise<Result> {
  const { flags, detect: detecting, prompt: printing, force } = parseInitArgs(args)
  const root = process.cwd()

  if (printing) {
    return { data: { prompt: ADOPTION_PROMPT }, text: ADOPTION_PROMPT }
  }

  if (detecting) {
    const detected = detect(root)
    const found = detected.apps.map(
      (app) =>
        `  ${app.name}: ${app.type}, ${app.stack}, in ${app.path === '.' ? 'the root' : app.path}`,
    )

    return {
      data: detected,
      text: [
        `${detected.name}, ${detected.architecture}`,
        ...(found.length > 0 ? found : ['  no api, web or mobile app recognized']),
        ...detected.warnings,
      ].join('\n'),
    }
  }

  // A Prumo project already follows these conventions under the old name, so it is converted rather than adopted.
  if (isPrumoProject(root)) {
    const converted = convert({ root, force })

    return {
      data: converted,
      text: [
        `Converted from Prumo ${converted.from} to Lore ${converted.to}: .prumo/ is now .lore/, and the name changed in ${converted.changed.length} files.`,
        ...(converted.removedUpgrades
          ? ["Prumo's upgrade reports in .prumo/upgrades/ were removed; Git keeps them."]
          : []),
        'Review the change with `git status` and `git diff`, then commit it.',
      ].join('\n'),
    }
  }

  const interactive = !json && process.stdin.isTTY === true && process.stdout.isTTY === true

  if (interactive) {
    prompt.intro('Lore into an existing project: only its conventions are written, no code.')
  }

  const adoption = await resolveAdoption(root, flags, interactive ? initAsker() : undefined)

  if (!json) {
    for (const warning of adoption.warnings) {
      prompt.log.warn(warning)
    }
  }

  await adopt(requireAssets(assetsFor()).knowledge, root, adoption)

  const { warnings, ...chosen } = adoption

  if (!json) {
    prompt.outro(`Lore's conventions are in ${adoption.name}.`)
    process.stdout.write(
      `Hand this to your assistant to begin, or print it again with \`lore init --prompt\`:\n\n${ADOPTION_PROMPT}\n`,
    )
  }

  return { data: { ...chosen, target: root, warnings, prompt: ADOPTION_PROMPT }, text: '' }
}

async function runSync(args: string[], json: boolean): Promise<Result> {
  const { values } = parseArgs({
    args,
    options: {
      prompt: { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
    },
  })

  if (values.prompt) {
    const prompt = lastSyncPrompt(process.cwd())

    return { data: { prompt }, text: prompt }
  }

  await requireTools(['git'])
  const assets = requireAssets(assetsFor())
  const root = findProjectRoot(process.cwd())

  if ((await readCompany(root)) !== undefined) {
    const synced = await syncCompany({ ...assets, cwd: root })

    if (synced.upToDate) {
      return { data: synced, text: `${synced.company}'s rules are already Lore ${synced.to}'s.` }
    }

    const summary = [
      `Brought ${synced.company}'s copy of Lore's rules from ${synced.from} to ${synced.to}, on the branch ${synced.branch}: ${synced.changed.length} files changed, ${synced.review.length} of the company's rules and ${synced.templates.length} of its templates to review.`,
      `The report is ${synced.report}. Push the branch and open its pull request once reviewed. Hand this to your assistant, or print it again with \`lore sync --prompt\`:`,
      '',
      synced.prompt ?? '',
    ]

    return { data: synced, text: summary.join('\n') }
  }

  if (!json) {
    prompt.log.step(
      "Generating what the project was given and what it is given now; an older version comes from its tag in Lore's clone.",
    )
  }

  const synced = await syncProject({
    ...assets,
    cwd: process.cwd(),
    childOutput: json ? 'stderr' : 'inherit',
  })
  const moved = [
    ...(synced.company === undefined
      ? []
      : [
          `${synced.company.name}'s rules from ${synced.company.from.slice(0, 7)} to ${synced.company.to.slice(0, 7)}`,
        ]),
    ...(synced.from === synced.to ? [] : [`Lore from ${synced.from} to ${synced.to}`]),
  ]

  if (synced.upToDate) {
    return {
      data: synced,
      text: `This project is already on Lore ${synced.to}${synced.company === undefined ? '' : ` and ${synced.company.name}'s latest rules`}.`,
    }
  }

  const summary = [
    `Synced ${moved.join(', and ')}, on the branch ${synced.branch}: ${synced.context.length} rules changed in .lore/${synced.adopted ? '' : `, ${synced.code.length} files in code.patch`}${synced.decisions.length === 0 ? '' : `, ${synced.decisions.length} decisions of the company's`}.`,
    `The report is ${synced.report}. Hand this to your assistant, or print it again with \`lore sync --prompt\`:`,
    '',
    synced.prompt ?? '',
  ]

  return { data: synced, text: summary.join('\n') }
}

async function runCheck(args: string[]): Promise<Result> {
  parseArgs({ args, options: { json: { type: 'boolean', default: false } } })
  const root = findProjectRoot(process.cwd())
  const checked =
    (await readCompany(root)) === undefined ? await checkProject({ root }) : checkCompany(root)

  return { data: checked, text: checkText(checked), exitCode: checked.passed ? 0 : 1 }
}

async function runAdd(args: string[], json: boolean): Promise<Result> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      'skip-install': { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
    },
  })
  const [type, name, ...extra] = positionals

  if (type === undefined || extra.length > 0) {
    throw new CliError(
      'usage',
      'Usage: lore add <type> [name], as in `lore add web backoffice` or `lore add web:next blog`.',
    )
  }

  const entry = parseTypeEntry(type, 'lore add', 'invalid_app')
  const interactive = !json && process.stdin.isTTY === true && process.stdout.isTTY === true
  // Asked like `lore new` asks it; a script that names no framework gets Vite.
  const framework =
    entry.type !== 'web' || entry.framework !== undefined || !interactive
      ? entry.framework
      : await terminalAsker(() => undefined).framework(name ?? entry.type)

  const install = !values['skip-install']
  await requireTools(install ? ['pnpm'] : [])

  const added = await addApp({
    ...requireAssets(assetsFor()),
    cwd: process.cwd(),
    type: entry.type,
    framework,
    name,
    install,
    childOutput: json ? 'stderr' : 'inherit',
  })
  const steps = [
    ...(install ? [] : ['pnpm install']),
    added.port === undefined
      ? `pnpm ${added.app.name}  # runs its job once, against the API in its .env`
      : `pnpm ${added.app.name}  # on port ${added.port}`,
  ]

  return {
    data: added,
    text: `Added ${added.app.name}, ${added.app.type === 'api' ? 'an' : 'a'} ${added.app.type}, in apps/${added.app.name}.\nNext:\n${steps.map((step) => `  ${step}\n`).join('')}`,
  }
}

// What a person decides, from the flags, and in a terminal asked for what they leave out.
const DECISION_FIELDS = [
  { key: 'title', message: 'Title of the decision' },
  { key: 'decided', message: 'What holds from now on' },
  { key: 'options', message: 'The options weighed' },
  { key: 'why', message: 'Why' },
] as const

// In a working copy of a company's repository: the decision on a branch of its own, and the assistant's prompt.
async function runDecide(args: string[], json: boolean): Promise<Result> {
  const { values } = parseArgs({
    args,
    options: {
      title: { type: 'string' },
      decided: { type: 'string' },
      options: { type: 'string' },
      why: { type: 'string' },
      rules: { type: 'string' },
      json: { type: 'boolean', default: false },
    },
  })
  const interactive = !json && process.stdin.isTTY === true && process.stdout.isTTY === true
  const ask = async (message: string, placeholder?: string): Promise<string> => {
    const answer = await prompt.text({
      message,
      ...(placeholder === undefined ? {} : { placeholder }),
    })

    if (prompt.isCancel(answer)) {
      throw new CliError('declined', 'Nothing was proposed.')
    }

    return answer ?? ''
  }
  const fields: Record<(typeof DECISION_FIELDS)[number]['key'], string> = {
    title: '',
    decided: '',
    options: '',
    why: '',
  }

  for (const { key, message } of DECISION_FIELDS) {
    fields[key] = values[key] ?? (interactive ? await ask(message) : '')
  }

  const rules =
    values.rules ??
    (interactive
      ? await ask(
          'The rules it changes, under .lore/company/, comma-separated; none, and the assistant names them',
          'defaults/api/pagination.md',
        )
      : '')

  await requireTools(['git'])

  const proposed = await proposeDecision({
    root: findProjectRoot(process.cwd()),
    proposal: { ...fields, rules: rules.split(',') },
  })

  return {
    data: proposed,
    text: `Proposed ${proposed.file}, as one commit on the branch ${proposed.branch}.
Pushing it and opening the pull request are yours. First, give your assistant this prompt:

${proposed.prompt}`,
  }
}

// A company's repository: written once, then used by every person who starts a project of the company's.
async function runCompany(args: string[]): Promise<Result> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { name: { type: 'string' }, json: { type: 'boolean', default: false } },
  })
  const [action, where, ...extra] = positionals

  if (extra.length > 0) {
    throw new CliError('usage', `Unexpected argument: ${extra.join(' ')}`)
  }

  await requireTools(['git'])

  if (action === 'init' && where !== undefined) {
    if (values.name === undefined) {
      throw new CliError('usage', 'lore company init needs --name <company>.')
    }

    const target = resolve(where)
    const created = await initCompany({
      knowledge: requireAssets(assetsFor()).knowledge,
      target,
      name: values.name,
    }).catch((error: unknown) => {
      throw new CliError('invalid_input', error instanceof Error ? error.message : String(error))
    })

    return {
      data: created,
      text: `Wrote ${created.config.company}'s rules in ${target}, with Lore ${created.config.lore}'s.
Next: commit it, push it to a private repository of the company's, and run \`lore company use <address>\`.`,
    }
  }

  if (action === 'use' && where !== undefined && values.name === undefined) {
    const used = await useCompany({ address: where }).catch((error: unknown) => {
      throw new CliError('invalid_input', error instanceof Error ? error.message : String(error))
    })

    return {
      data: used,
      text: `${used.company}'s rules, at ${used.revision.slice(0, 7)}, are the default company now (${used.folder}).`,
    }
  }

  if (action === 'projects' && where === undefined && values.name === undefined) {
    const listed = await checkCompanyProjects({ root: findProjectRoot(process.cwd()) })
    const failed = listed.projects.some(
      (project) => 'problem' in project || !project.checked.passed,
    )

    return { data: listed, text: companyProjectsText(listed), exitCode: failed ? 1 : 0 }
  }

  if (action === 'verify' && where === undefined && values.name === undefined) {
    await requireTools(['pnpm'])

    const json = values.json
    const verified = await verifyCompany({
      root: findProjectRoot(process.cwd()),
      assets: requireAssets(assetsFor()),
      script: join(loreRoot(), 'cli', 'scripts', 'verify.mjs'),
      output: json ? 'stderr' : 'inherit',
      announce: (line) => process.stderr.write(`${line}\n`),
    })
    const failed = verified.cases.some((each) => !each.passed)

    return { data: verified, text: companyVerifiedText(verified), exitCode: failed ? 1 : 0 }
  }

  throw new CliError(
    'usage',
    'Usage: lore company init <folder> --name <company>, lore company use <address>, lore company projects, or lore company verify.',
  )
}

async function runClean(args: string[], json: boolean): Promise<Result> {
  const { values } = parseArgs({
    args,
    options: {
      'dry-run': { type: 'boolean', default: false },
      yes: { type: 'boolean', default: false },
      force: { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
    },
  })

  const plan = await planClean({
    cwd: process.cwd(),
    templates: requireAssets(assetsFor()).templates,
    force: values.force,
  })
  const pending = plan.items.some((item) => item.status === 'pending')
  const result = (applied: boolean): Result => ({
    data: { root: plan.root, dryRun: values['dry-run'], applied, items: plan.items },
    text: cleanText(plan.items),
  })

  if (!pending || values['dry-run']) {
    return result(false)
  }

  if (!values.yes) {
    const interactive = !json && process.stdin.isTTY === true && process.stdout.isTTY === true

    if (!interactive) {
      throw new CliError('needs_input', 'Outside an interactive terminal, pass --yes to clean.')
    }

    console.log(cleanText(plan.items))
    const confirmed = await prompt.confirm({ message: 'Remove these?', initialValue: false })

    if (prompt.isCancel(confirmed) || !confirmed) {
      throw new CliError('declined', 'Nothing was removed.')
    }
  }

  await plan.apply()
  return result(true)
}

// A command that takes no options of its own still refuses one it does not know.
function noOptions(args: string[], positionals = 0): string[] {
  const parsed = parseArgs({
    args,
    allowPositionals: true,
    options: { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
  })

  if (parsed.positionals.length > positionals) {
    throw new CliError(
      'usage',
      `Unexpected argument: ${parsed.positionals.slice(positionals).join(' ')}`,
    )
  }

  return parsed.positionals
}

const GLOBAL_OPTIONS = ['--json', '--help', '-h', '--version', '-v']

async function main(argv: string[]): Promise<void> {
  const json = argv.includes('--json')
  const index = argv.findIndex((arg) => !arg.startsWith('-'))
  const command = index === -1 ? undefined : argv[index]
  const args = index === -1 ? [] : argv.slice(index + 1)
  const wantsHelp = argv.includes('--help') || argv.includes('-h')
  const name = command ?? (argv.includes('--version') || argv.includes('-v') ? 'version' : 'help')

  try {
    const unknown = argv
      .slice(0, index === -1 ? argv.length : index)
      .find((arg) => !GLOBAL_OPTIONS.includes(arg))

    if (unknown !== undefined) {
      throw new CliError('usage', `Unknown option "${unknown}". Run \`lore help\`.`)
    }

    let result: Result

    if (wantsHelp && command !== undefined && command !== 'help') {
      result = help(command)
    } else if (name === 'help') {
      const [topic] = noOptions(args, 1)
      result = help(topic)
    } else if (name === 'version') {
      noOptions(args)
      const current = cliVersion()
      result = { data: { version: current }, text: current }
    } else if (name === 'doctor') {
      noOptions(args)
      const report = await doctor()
      if (!report.ready) {
        throw new CliError('not_ready', 'This machine is missing something Lore needs.', report)
      }
      result = { data: report, text: doctorText(report) }
    } else if (name === 'db') {
      // The script writes its own output, --json included.
      process.exitCode = await runDatabase(args, process.cwd())
      return
    } else if (name === 'clean') {
      result = await runClean(args, json)
    } else if (name === 'new') {
      result = await runNew(args, json)
    } else if (name === 'init') {
      result = await runInit(args, json)
    } else if (name === 'sync') {
      result = await runSync(args, json)
    } else if (name === 'check') {
      result = await runCheck(args)
    } else if (name === 'add') {
      result = await runAdd(args, json)
    } else if (name === 'decide') {
      result = await runDecide(args, json)
    } else if (name === 'company') {
      result = await runCompany(args)
    } else if (name === 'self-update') {
      // npm writes its own output.
      noOptions(args)
      process.exitCode = await runSelfUpdate()
      return
    } else {
      throw new CliError('unknown_command', `Unknown command "${name}". Run \`lore help\`.`)
    }

    if (json) {
      writeEnvelope({ ok: true, command: name, data: result.data })
    } else if (result.text !== '') {
      console.log(result.text)
    }

    // A command that ran and found something wrong, as `lore check` does, says so in its exit code.
    if (result.exitCode !== undefined && result.exitCode !== 0) {
      process.exitCode = result.exitCode
    }
  } catch (error: unknown) {
    const envelope = errorEnvelope(name, error)

    if (json) {
      writeEnvelope(envelope)
    } else if (error instanceof CliError && error.code === 'not_ready') {
      console.error(doctorText(error.data as Parameters<typeof doctorText>[0]))
    } else {
      console.error(envelope.ok ? '' : envelope.error.message)
    }

    process.exitCode = 1
  }
}

await main(process.argv.slice(2))
