// What a project is made of. The CLI lists a workspace's apps in .lore/config.json; where each sits is the one piece
// of Lore's layout the Desktop still has to know.
import type { App, AppType, Project, ProjectConfig } from './ipc.ts'

/** The apps a config describes; one written before 0.6.0 holds one per type, named after it. */
export function appsOf(config: ProjectConfig): App[] {
  return config.apps ?? config.types.map((type) => ({ name: type, type }))
}

/** The types of a set of apps, each once, in the order they first appear. */
export function typesOf(apps: App[]): AppType[] {
  return [...new Set(apps.map((app) => app.type))]
}

/**
 * Where an app sits: where it was found, in an adopted project; otherwise the project itself when it is alone, and
 * `apps/<name>` in a workspace.
 */
export function appDirectory(project: Project, app: App): string {
  if (app.path !== undefined) {
    return app.path === '.' ? project.path : `${project.path}/${app.path}`
  }

  return project.config?.architecture === 'alone'
    ? project.path
    : `${project.path}/apps/${app.name}`
}

/**
 * The last segment of a path, for the renderer, which has no `node:path`. Either separator counts: a path the main
 * process hands over on Windows is written with backslashes.
 */
export function folderName(path: string): string {
  return (
    path
      .split(/[\\/]/)
      .filter((segment) => segment !== '')
      .at(-1) ?? path
  )
}
