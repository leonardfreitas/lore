import { zodResolver } from '@hookform/resolvers/zod'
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

type TemporaryPasswordValues = z.infer<typeof schema>

const FIELDS = ['currentPassword', 'password'] as const

// An account the staff opened, or whose password they reset, signs in with a temporary password and chooses its own
// here, before anything else: the API answers nothing else until then. The temporary one is asked again, as the
// change of a password asks for the current one, and the auth client keeps the tokens the change hands back.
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
    <View className="gap-4">
      <Text className="text-sm text-neutral-500">{messages.auth.temporaryPassword.intro}</Text>
      <FormError errors={errors} />
      <Controller
        control={form.control}
        name="currentPassword"
        render={({ field }) => (
          <Field
            label={messages.auth.temporaryPassword.current}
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
            label={messages.auth.temporaryPassword.new}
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
        label={messages.auth.temporaryPassword.submit}
        disabled={isSubmitting}
        onPress={form.handleSubmit(onSubmit)}
      />
    </View>
  )
}
