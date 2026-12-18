# Forms in React Hook Form

## Rule

Configure `useForm` with `mode: 'onTouched'` and `reValidateMode: 'onChange'`.

Map the API's errors with the one function in `features/forms/` (`server-errors.ts`): `setError` on each matching
field, and the form-level error on `root.server`. Disable the submit button while `isSubmitting`.

## Rationale

`onTouched` and `onChange` are the library's names for *validate once left, then on every change*. `root.server` is
React Hook Form's place for an error belonging to no field, so it is not cleared when a field revalidates.

## Applies to

Every form, in every client.

## Examples

```
✅  useForm({ resolver: zodResolver(schema), mode: 'onTouched', reValidateMode: 'onChange' })
❌  useForm({ resolver: zodResolver(schema), mode: 'onChange' })     red while still typing

✅  form.setError('root.server', { message: err.title })
❌  form.setError('email', { message: err.title })                   an error that is not the email's
```

## Enforcement

**The form library.** `isSubmitting` and the validation modes are configuration, not code that can drift per form.
