import { expect, test } from 'vitest'
import type { Project } from './ipc.ts'
import { appDirectory, appsOf, folderName } from './parts.ts'

const config: NonNullable<Project['config']> = {
  types: ['api', 'web', 'mobile'],
  architecture: 'monorepo',
  multiTenant: false,
  multiLanguage: false,
  languages: ['en'],
  mcp: false,
  signIn: ['password'],
  email: false,
  social: [],
}

test('a config written before 0.6.0 holds one app per type, named after it', () => {
  expect(appsOf(config)).toEqual([
    { name: 'api', type: 'api' },
    { name: 'web', type: 'web' },
    { name: 'mobile', type: 'mobile' },
  ])
})

test('a folder name comes from either separator', () => {
  expect(folderName('/Users/someone/code/shop')).toBe('shop')
  expect(folderName('C:\\Users\\someone\\code\\shop')).toBe('shop')
  expect(folderName('/Users/someone/code/shop/')).toBe('shop')
})

test('an app sits apps/<name> in a workspace, at the root alone, and where it was found when adopted', () => {
  const workspace: Project = { path: '/tmp/shop', name: 'shop', found: true, config }
  const alone: Project = { ...workspace, config: { ...config, architecture: 'alone' } }

  expect(appDirectory(workspace, { name: 'api', type: 'api' })).toBe('/tmp/shop/apps/api')
  expect(appDirectory(alone, { name: 'web', type: 'web' })).toBe('/tmp/shop')
  expect(appDirectory(workspace, { name: 'server', type: 'api', path: 'services/server' })).toBe(
    '/tmp/shop/services/server',
  )
  expect(appDirectory(workspace, { name: 'web', type: 'web', path: '.' })).toBe('/tmp/shop')
})
