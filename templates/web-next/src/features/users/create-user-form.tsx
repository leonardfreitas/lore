'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  type ApiClient,
  type CreatedUser,
  createUser,
  ROLES,
  type Role,
  usersQuery,
} from '@/api-contract'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { FormError } from '@/features/forms/form-error'
import { applyServerError } from '@/features/forms/server-errors'
import { useMessages } from '@/i18n/i18n'
import { useRoleNames } from './role-names'

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email().max(254),
  roles: z.array(z.enum(ROLES)),
})

type CreateUserValues = z.infer<typeof schema>

const FIELDS = ['name', 'email', 'roles'] as const

// Opens an account with the roles chosen. The answer carries its temporary password, which the screen shows once.
export function CreateUserForm({
  api,
  onCreated,
}: {
  api: ApiClient
  onCreated: (created: CreatedUser) => void
}) {
  const messages = useMessages()
  const roleNames = useRoleNames()
  const queryClient = useQueryClient()
  const form = useForm<CreateUserValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', roles: ['member'] satisfies Role[] },
  })
  const { errors, isSubmitting } = form.formState

  const mutation = useMutation({
    mutationFn: (values: CreateUserValues) => createUser(api, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersQuery(api).queryKey }),
  })

  async function onSubmit(values: CreateUserValues) {
    try {
      onCreated(await mutation.mutateAsync(values))
    } catch (error) {
      applyServerError(error, FIELDS, form.setError, messages)
      return
    }

    form.reset()
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{messages.users.create.title}</h2>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
        <FormError errors={errors} />
        <FieldGroup>
          <Field data-invalid={errors.name !== undefined}>
            <FieldLabel htmlFor="newUserName">{messages.users.create.name}</FieldLabel>
            <Input id="newUserName" {...form.register('name')} />
            <FieldError errors={[errors.name]} />
          </Field>
          <Field data-invalid={errors.email !== undefined}>
            <FieldLabel htmlFor="newUserEmail">{messages.users.create.email}</FieldLabel>
            <Input id="newUserEmail" type="email" {...form.register('email')} />
            <FieldError errors={[errors.email]} />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">{messages.users.roles}</legend>
            {ROLES.map((role) => (
              <label key={role} className="flex items-center gap-2 text-sm">
                <input type="checkbox" value={role} {...form.register('roles')} />
                {roleNames[role]}
              </label>
            ))}
          </fieldset>
        </FieldGroup>
        <Button type="submit" disabled={isSubmitting}>
          {messages.users.create.submit}
        </Button>
      </form>
    </section>
  )
}
