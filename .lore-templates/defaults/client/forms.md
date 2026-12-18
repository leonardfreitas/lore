# Forms

## Rule

Validate a form in the browser for immediate feedback, and let the API's answer win.

On a failed submission, show each error the API names beside its field. **Turn anything that matches no field into a
form-level error**, shown at the top with the `requestId`, through one function every form calls. Show an error
carrying no field the same way: form-level, with its `title` and the `requestId`. A wrong password is this case: the
API names no field, so as not to say whether the email exists.

Validate a field once it has been left, and again on every change after it has shown an error.

Disable the submit button while submitting. Never clear the form on error.

## Rationale

**A form's validation is not the server's.** The API validates its own input and trusts no client; the form's exists
for immediate feedback. When the two disagree, the server wins, which is why unmatched errors must surface rather than
vanish.

That is the hole the mapping rule exists for. The server can reject a field this form does not have, because its
rules changed or the validation is business rather than shape. Walking only the form's own fields makes that
disappear: the user presses save, nothing happens, nothing is shown. A button that does nothing is the most
frustrating failure there is and leaves support nothing to work from. One function rather than a loop in each form,
because the loop is where the silent failure lives, and three copies of it diverge.

Validating on leaving a field, then on every change, separates two moments that look like one. Before a field has
errored the user is not interrupted; after it has, they are correcting and want to know when it is right. Validating
on every change alone turns a field red while someone is still typing; on submit alone reports the third field's
problem after twelve have been filled.

Disabling the button prevents the most common cause of duplicate records. Preserving the form on error prevents
losing twelve fields of typing over a problem that was not the user's.

## Applies to

Every form, in every client.

## Examples

```
✅  for (const [field, texts] of Object.entries(err.errors))
      isKnown(field) ? setError(field, …) : addFormError(texts)
❌  for (const field of Object.keys(form.getValues()))
      if (err.errors[field]) setError(field, …)     // unknown fields vanish

✅  <button disabled={isSubmitting}>
❌  <button>                       // a double click creates two records
```

## Enforcement

**A test, where one exists.** Rendering the form against a fake transport that returns `400` with an `errors` map,
and asserting the message appears **inside that field**, fails the moment the mapping breaks.

**Review only.** That unmatched field errors are surfaced rather than dropped; the failure is silent and looks like a
button that does nothing. And that a form is not reset in an error branch.
