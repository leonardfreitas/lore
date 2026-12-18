# Structure defaults

## Rule

The domain imports, outside itself, the library of its DTOs and that of its decorators, today `zod` and `tsyringe`,
and an ORM's relation types by name where the ORM's rules allow them. Nothing else.

A module holds only these folders, each created with its first file:

| Folder | Holds | File |
|---|---|---|
| `entities/` | A plain class with the data and the behaviour of one entity | `<name>.entity.ts` |
| `repositories/` | The port to persistence: an interface and its token, in one file | `<name>.repository.ts` |
| `ports/` | Any other port, such as a token signer: an interface and its token | `<name>.port.ts` |
| `use-cases/` | One class per use case | `<verb>-<noun>.use-case.ts` |
| `dto/` | The schemas of what enters and leaves, and their inferred types | `<name>.dto.ts` |
| `errors/` | Classes extending `DomainError` | `<name>.error.ts` |
| `services/` | A pure function spanning several entities of the module | `<name>.service.ts` |

Name every file with its role suffix, including where the folder already says it.

Put logic about one entity in a method of that entity. Put logic spanning several in an exported function under
`services/`, imported directly.

Do not write barrel files. An `index.ts` that holds code of its own, as `src/infra/di/index.ts` does, is not one.

Put in `src/domain/shared/` only a primitive every module uses or a second module has come to need, in a folder named
for its role: `errors/`, `transactions/`. A capability with a name of its own, such as `notifications`, `pdf` or
`storage`, is a module, not a shared file.

## Rationale

The suffix is always written because the same name lives in several layers. `update-profile` is both a DTO and a use
case; `profile` is an entity, a schema, a port and an adapter. Without the suffix, an editor shows four tabs named
`profile.ts` and a file search cannot tell them apart. A rule of *suffix where it collides* would need judging at
every new file and would rename old files when a new one arrived.

Barrel files are refused because they are how an invisible cycle forms: a file imports the index that imports it
back.

A folder exists only with its first file because Git does not keep an empty one, and a folder waiting to be filled is
filled for its own sake. `domain/shared/` has an admission test because a shared folder without one only grows;
requiring a role for each folder forces the question *what is this*.

## Applies to

Every file under `src/domain/`.

## Examples

```
✅  domain/users/entities/profile.entity.ts
    domain/users/repositories/profile.repository.ts        interface + PROFILE_REPOSITORY
    domain/users/use-cases/update-profile.use-case.ts
    domain/users/dto/update-profile.dto.ts
✅  domain/auth/ports/access-tokens.port.ts              interface + ACCESS_TOKENS
❌  domain/auth/repositories/access-tokens.repository.ts  stores nothing
❌  domain/users/profile.ts                                 no role suffix

✅  profile.update(changes)                      one entity
✅  domain/orders/services/order-total.service.ts   several entities
❌  a private function copied into two use cases

✅  import { FindProfileUseCase } from '@/domain/users/use-cases/find-profile.use-case'
❌  import { FindProfileUseCase } from '@/domain/users'
```

## Enforcement

**Lint.** The check on what the domain imports reads this list, and a barrel file fails the lint
(`libs/biome/api/structure.md`).

**Review only.** That `domain/shared/` admits only primitives.
