'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import type { AuthClient } from '@/api-contract'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { FormError } from '@/features/forms/form-error'
import { applyServerError } from '@/features/forms/server-errors'
import { useMessages } from '@/i18n/i18n'

const schema = z.object({
  currentPassword: z.string().min(1).max(128),
  password: z.string().min(8).max(128),
})

type TemporaryPasswordValues = z.infer<typeof schema>

const FIELDS = ['currentPassword', 'password'] as const

// An account the staff opened, or whose password they reset, signs in with a temporary password and chooses its own
// here, before anything else: the API answers nothing else until then. The temporary one is asked again, as the
// change of a password asks for the current one.
export function TemporaryPasswordForm({
  auth,
  onChanged,
}: {
  auth: Pick<AuthClient, 'changePassword'>
  onChanged: () => Promise<unknown>
}) {
  const messages = useMessages()
  const form = useForm<TemporaryPasswordValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { currentPassword: '', password: '' },
  })
  const { errors, isSubmitting } = form.formState

  async function onSubmit(values: TemporaryPasswordValues) {
    try {
      await auth.changePassword(values)
    } catch (error) {
      applyServerError(error, FIELDS, form.setError, messages)
      return
    }

    await onChanged()
  }

  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{messages.auth.temporaryPassword.intro}</p>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
        <FormError errors={errors} />
        <FieldGroup>
          <Field data-invalid={errors.currentPassword !== undefined}>
            <FieldLabel htmlFor="temporaryPassword">
              {messages.auth.temporaryPassword.current}
            </FieldLabel>
            <Input
              id="temporaryPassword"
              type="password"
              autoComplete="current-password"
              {...form.register('currentPassword')}
            />
            <FieldError errors={[errors.currentPassword]} />
          </Field>
          <Field data-invalid={errors.password !== undefined}>
            <FieldLabel htmlFor="ownPassword">{messages.auth.temporaryPassword.new}</FieldLabel>
            <Input
              id="ownPassword"
              type="password"
              autoComplete="new-password"
              {...form.register('password')}
            />
            <FieldError errors={[errors.password]} />
          </Field>
        </FieldGroup>
        <Button type="submit" disabled={isSubmitting}>
          {messages.auth.temporaryPassword.submit}
        </Button>
      </form>
    </section>
  )
}
