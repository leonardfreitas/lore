'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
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

type PasswordValues = z.infer<typeof schema>

const FIELDS = ['currentPassword', 'password'] as const

// The signed-in person's password, changed with the current one: every other session ends, and this one goes on.
export function PasswordForm({ auth }: { auth: Pick<AuthClient, 'changePassword'> }) {
  const messages = useMessages()
  const [changed, setChanged] = useState(false)
  const form = useForm<PasswordValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { currentPassword: '', password: '' },
  })
  const { errors, isSubmitting } = form.formState

  async function onSubmit(values: PasswordValues) {
    setChanged(false)

    try {
      await auth.changePassword(values)
    } catch (error) {
      applyServerError(error, FIELDS, form.setError, messages)
      return
    }

    form.reset()
    setChanged(true)
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{messages.profile.password.title}</h2>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
        <FormError errors={errors} />
        {changed && (
          <p role="status" className="text-sm text-muted-foreground">
            {messages.profile.password.changed}
          </p>
        )}
        <FieldGroup>
          <Field data-invalid={errors.currentPassword !== undefined}>
            <FieldLabel htmlFor="currentPassword">{messages.profile.password.current}</FieldLabel>
            <Input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              {...form.register('currentPassword')}
            />
            <FieldError errors={[errors.currentPassword]} />
          </Field>
          <Field data-invalid={errors.password !== undefined}>
            <FieldLabel htmlFor="newPassword">{messages.profile.password.new}</FieldLabel>
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              {...form.register('password')}
            />
            <FieldError errors={[errors.password]} />
          </Field>
        </FieldGroup>
        <Button type="submit" disabled={isSubmitting}>
          {messages.profile.password.submit}
        </Button>
      </form>
    </section>
  )
}
