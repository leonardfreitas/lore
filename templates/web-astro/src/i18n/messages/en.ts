// What the app says in English.
export const en = {
  language: 'Language',
  home: {
    title: 'Home',
    // What a search result says about the app: one sentence of your own, in every language.
    description: 'Replace this with one sentence that tells a search result what this app is.',
    body: 'This page is built once, ahead of time, and served as static HTML, with no React. Everything behind the sign-in runs in the browser.',
    signIn: 'Sign in',
  },
  forms: {
    tryAgainIn: 'Try again in {seconds} seconds.',
    signInAgain: 'Sign in again',
    // lore:codes
    code: 'Code',
    sixDigits: 'Enter the 6 digits we sent',
    sendNewCode: 'Send a new code',
    sendNewCodeIn: 'Send a new code in {seconds}s',
    newCodeSent: 'A new code is on its way. The previous one no longer works.',
    // lore:end-codes
    cancel: 'Cancel', // lore:contact
  },
  auth: {
    email: 'Email',
    signIn: {
      title: 'Sign in',
      submit: 'Sign in',
      withPassword: 'Sign in with a password',
      withCode: 'Sign in with a code instead',
      // lore:password
      password: 'Password',
      // lore:sign-up
      noAccount: 'No account?',
      signUp: 'Sign up',
      // lore:end-sign-up
      forgot: 'Forgot your password?', // lore:email
      // lore:end-password
    },
    // lore:sign-up
    signUp: {
      title: 'Create an account',
      name: 'Name',
      submit: 'Create account',
      registered: 'Already registered?',
      signIn: 'Sign in',
    },
    // lore:end-sign-up
    // lore:code-sign-in
    code: {
      // lore:email-code
      useEmail: 'Use email instead',
      anotherEmail: 'Use another email',
      // lore:end-email-code
      // lore:phone-code
      phone: 'Phone number',
      phoneHint: 'A mobile number, with its country code, as +1 415 555 2671.',
      phoneRequired: 'Enter your mobile number',
      usePhone: 'Use a phone number instead',
      anotherNumber: 'Use another number',
      // lore:end-phone-code
      send: 'Send me a code',
      createsAccount: 'No account yet? The code creates one.',
      sentTo: 'We sent a 6-digit code to {to}.',
    },
    // lore:end-code-sign-in
    // lore:email
    verifyEmail: {
      title: 'Confirm your email',
      sixDigits: 'Enter the 6 digits from the email',
      sentTo: 'We sent a 6-digit code to {email}.',
      submit: 'Confirm email',
    },
    forgotPassword: {
      title: 'Reset your password',
      submit: 'Send a reset code',
    },
    resetPassword: {
      title: 'Choose a new password',
      sentTo: 'If {email} has an account, a 6-digit code is on its way to it.',
      password: 'New password',
      submit: 'Set the new password',
    },
    // lore:end-email
    // lore:social
    social: {
      failed: 'The sign-in did not complete. Try again.',
      emailUnverified: 'That account’s email is not verified with the provider.',
      notConfigured: 'That sign-in is not set up yet.',
      google: 'Continue with Google', // lore:google
      // lore:apple
      apple: 'Continue with Apple',
      deleted: 'Your account was deleted.',
      // lore:end-apple
    },
    // lore:end-social
    // lore:staff
    temporaryPassword: {
      title: 'Choose your password',
      intro: 'Your account has a temporary password. Choose a password of your own to go on.',
      current: 'Temporary password',
      new: 'New password',
      submit: 'Save password',
    },
    // lore:end-staff
    signOut: 'Sign out',
  },
  profile: {
    title: 'Your profile',
    loadFailed: 'Your profile could not be loaded.',
    displayName: 'Display name',
    timezone: 'Timezone',
    save: 'Save',
    // lore:contact
    contact: {
      title: 'How you sign in',
      current: '{channel}: {address}',
      none: 'none yet',
      send: 'Send a code there',
      sentTo: 'If {to} is free, a 6-digit code is on its way there.',
      confirm: 'Confirm',
      stale: 'To change how you sign in, sign in again first.',
      // lore:mail
      email: 'Email',
      addEmail: 'Add an email',
      changeEmail: 'Change your email',
      newEmail: 'New email',
      // lore:end-mail
      // lore:sms
      phone: 'Phone number',
      addPhone: 'Add a phone number',
      changePhone: 'Change your phone number',
      newPhone: 'New phone number',
      // lore:end-sms
    },
    // lore:end-contact
    // lore:password
    password: {
      title: 'Password',
      current: 'Current password',
      new: 'New password',
      submit: 'Change password',
      changed: 'Your password was changed, and every other session was signed out.',
    },
    // lore:end-password
    // lore:self-deletion
    deletion: {
      delete: 'Delete account',
      warning: 'This deletes your account and everything in it. It cannot be undone.',
      failed: 'Your account could not be deleted. Try again.',
      confirm: 'Delete my account',
      keep: 'Keep my account',
      stale: 'To delete your account, sign in again first.',
      // lore:apple
      apple: 'Your account signs in with Apple. Confirm with Apple to delete it.',
      continueWithApple: 'Continue with Apple',
      // lore:end-apple
    },
    // lore:end-self-deletion
  },
  // lore:mcp
  consent: {
    title: 'Allow access',
    expired: 'This request has expired or was already answered. Start again from the application.',
    wants: '{client} ({host}) wants to act on your behalf.',
    abilities: 'What it will be able to do',
    sentTo: 'If you allow it, you will be sent to {host}.',
    device:
      'It returns to a program on this device. Allow it only if you started this from a program you trust.',
    failed: 'The authorization could not be completed. Start again from the application.',
    allow: 'Allow',
    deny: 'Deny',
  },
  // lore:end-mcp
  // lore:staff
  users: {
    title: 'Accounts',
    manage: 'Manage accounts',
    notAllowed: 'You cannot manage accounts.',
    create: {
      title: 'Open an account',
      name: 'Name',
      email: 'Email',
      submit: 'Open account',
    },
    roles: 'Roles',
    admin: 'Admin',
    member: 'Member',
    temporaryPassword: 'Temporary password for {email}, shown only now: {password}',
    you: 'you',
    disabled: 'Disabled',
    mustChangePassword: 'Has not chosen a password yet',
    disable: 'Disable',
    enable: 'Enable',
    resetPassword: 'New temporary password',
    more: 'Show more',
    failed: 'That did not work. Try again.',
  },
  // lore:end-staff
}
