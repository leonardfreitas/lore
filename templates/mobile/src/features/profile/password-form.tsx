import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Text, View } from 'react-native'
import { z } from 'zod'
import type { AuthClient } from '@/api-contract'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { FormError } from '@/features/forms/form-error'
import { applyServerError } from '@/features/forms/server-errors'
import { useMessages } from '@/i18n/i18n'

const schema = z.object({
  currentPassword: z.string().min(1).max(128),
  password: z.string().min(8).max(128),
})

type PasswordValues = z.infer<typeof schema>

const FIELDS = ['currentPassword', 'password'] as const

// The signed-in person's password, changed with the current one: every other session ends, and this one goes on
// with the new tokens the API hands back, which the auth client keeps.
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
    <View className="gap-4">
      <Text className="text-lg font-semibold text-neutral-900">
        {messages.profile.password.title}
      </Text>
      <FormError errors={errors} />
      {changed ? (
        <Text accessibilityRole="text" className="text-sm text-neutral-500">
          {messages.profile.password.changed}
        </Text>
      ) : null}
      <Controller
        control={form.control}
        name="currentPassword"
        render={({ field }) => (
          <Field
            label={messages.profile.password.current}
            secureTextEntry
            autoComplete="current-password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.currentPassword?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="password"
        render={({ field }) => (
          <Field
            label={messages.profile.password.new}
            secureTextEntry
            autoComplete="new-password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.password?.message}
          />
        )}
      />
      <Button
        label={messages.profile.password.submit}
        disabled={isSubmitting}
        onPress={form.handleSubmit(onSubmit)}
      />
    </View>
  )
}
