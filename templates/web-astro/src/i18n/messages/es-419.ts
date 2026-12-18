// What the app says in Latin American Spanish.
export const es419 = {
  language: 'Idioma',
  home: {
    title: 'Inicio',
    // What a search result says about the app: one sentence of your own, in every language.
    description:
      'Reemplaza esto por una frase que le diga a un resultado de búsqueda qué es esta app.',
    body: 'Esta página se genera una vez, de antemano, y se sirve como HTML estático, sin React. Todo lo que está detrás del inicio de sesión corre en el navegador.',
    signIn: 'Iniciar sesión',
  },
  forms: {
    tryAgainIn: 'Vuelve a intentarlo en {seconds} segundos.',
    signInAgain: 'Volver a iniciar sesión',
    // lore:codes
    code: 'Código',
    sixDigits: 'Ingresa los 6 dígitos que enviamos',
    sendNewCode: 'Enviar un código nuevo',
    sendNewCodeIn: 'Enviar un código nuevo en {seconds} s',
    newCodeSent: 'Un código nuevo va en camino. El anterior ya no sirve.',
    // lore:end-codes
    cancel: 'Cancelar', // lore:contact
  },
  auth: {
    email: 'Correo electrónico',
    signIn: {
      title: 'Iniciar sesión',
      submit: 'Iniciar sesión',
      withPassword: 'Iniciar sesión con contraseña',
      withCode: 'Iniciar sesión con un código',
      // lore:password
      password: 'Contraseña',
      // lore:sign-up
      noAccount: '¿No tienes cuenta?',
      signUp: 'Regístrate',
      // lore:end-sign-up
      forgot: '¿Olvidaste tu contraseña?', // lore:email
      // lore:end-password
    },
    // lore:sign-up
    signUp: {
      title: 'Crear una cuenta',
      name: 'Nombre',
      submit: 'Crear cuenta',
      registered: '¿Ya tienes cuenta?',
      signIn: 'Inicia sesión',
    },
    // lore:end-sign-up
    // lore:code-sign-in
    code: {
      // lore:email-code
      useEmail: 'Usar correo electrónico',
      anotherEmail: 'Usar otro correo',
      // lore:end-email-code
      // lore:phone-code
      phone: 'Número de celular',
      phoneHint: 'Un número de celular, con su código de país, como +52 55 1234 5678.',
      phoneRequired: 'Ingresa tu número de celular',
      usePhone: 'Usar un número de celular',
      anotherNumber: 'Usar otro número',
      // lore:end-phone-code
      send: 'Envíame un código',
      createsAccount: '¿Todavía no tienes cuenta? El código crea una.',
      sentTo: 'Enviamos un código de 6 dígitos a {to}.',
    },
    // lore:end-code-sign-in
    // lore:email
    verifyEmail: {
      title: 'Confirma tu correo electrónico',
      sixDigits: 'Ingresa los 6 dígitos del correo',
      sentTo: 'Enviamos un código de 6 dígitos a {email}.',
      submit: 'Confirmar correo',
    },
    forgotPassword: {
      title: 'Restablece tu contraseña',
      submit: 'Enviar un código para restablecerla',
    },
    resetPassword: {
      title: 'Elige una contraseña nueva',
      sentTo: 'Si {email} tiene una cuenta, un código de 6 dígitos va en camino.',
      password: 'Contraseña nueva',
      submit: 'Guardar la contraseña nueva',
    },
    // lore:end-email
    // lore:social
    social: {
      failed: 'No se completó el inicio de sesión. Vuelve a intentarlo.',
      emailUnverified: 'El correo de esa cuenta no está verificado con el proveedor.',
      notConfigured: 'Ese inicio de sesión todavía no está configurado.',
      google: 'Continuar con Google', // lore:google
      // lore:apple
      apple: 'Continuar con Apple',
      deleted: 'Se eliminó tu cuenta.',
      // lore:end-apple
    },
    // lore:end-social
    // lore:staff
    temporaryPassword: {
      title: 'Elige tu contraseña',
      intro: 'Tu cuenta tiene una contraseña temporal. Elige una contraseña propia para continuar.',
      current: 'Contraseña temporal',
      new: 'Nueva contraseña',
      submit: 'Guardar contraseña',
    },
    // lore:end-staff
    signOut: 'Cerrar sesión',
  },
  profile: {
    title: 'Tu perfil',
    loadFailed: 'No se pudo cargar tu perfil.',
    displayName: 'Nombre visible',
    timezone: 'Zona horaria',
    save: 'Guardar',
    // lore:contact
    contact: {
      title: 'Cómo inicias sesión',
      current: '{channel}: {address}',
      none: 'ninguno todavía',
      send: 'Enviar un código ahí',
      sentTo: 'Si {to} está libre, un código de 6 dígitos va en camino.',
      confirm: 'Confirmar',
      stale: 'Para cambiar cómo inicias sesión, primero vuelve a iniciar sesión.',
      // lore:mail
      email: 'Correo electrónico',
      addEmail: 'Agregar un correo electrónico',
      changeEmail: 'Cambiar tu correo electrónico',
      newEmail: 'Correo electrónico nuevo',
      // lore:end-mail
      // lore:sms
      phone: 'Número de celular',
      addPhone: 'Agregar un número de celular',
      changePhone: 'Cambiar tu número de celular',
      newPhone: 'Número de celular nuevo',
      // lore:end-sms
    },
    // lore:end-contact
    // lore:password
    password: {
      title: 'Contraseña',
      current: 'Contraseña actual',
      new: 'Nueva contraseña',
      submit: 'Cambiar la contraseña',
      changed: 'Tu contraseña se cambió, y se cerraron todas las demás sesiones.',
    },
    // lore:end-password
    // lore:self-deletion
    deletion: {
      delete: 'Eliminar cuenta',
      warning: 'Esto elimina tu cuenta y todo lo que contiene. No se puede deshacer.',
      failed: 'No se pudo eliminar tu cuenta. Vuelve a intentarlo.',
      confirm: 'Eliminar mi cuenta',
      keep: 'Conservar mi cuenta',
      stale: 'Para eliminar tu cuenta, primero vuelve a iniciar sesión.',
      // lore:apple
      apple: 'Tu cuenta inicia sesión con Apple. Confirma con Apple para eliminarla.',
      continueWithApple: 'Continuar con Apple',
      // lore:end-apple
    },
    // lore:end-self-deletion
  },
  // lore:mcp
  consent: {
    title: 'Permitir acceso',
    expired: 'Esta solicitud venció o ya se respondió. Vuelve a empezar desde la aplicación.',
    wants: '{client} ({host}) quiere actuar en tu nombre.',
    abilities: 'Lo que podrá hacer',
    sentTo: 'Si lo permites, irás a {host}.',
    device:
      'Vuelve a un programa en este dispositivo. Permítelo solo si empezaste esto desde un programa de confianza.',
    failed: 'No se pudo completar la autorización. Vuelve a empezar desde la aplicación.',
    allow: 'Permitir',
    deny: 'Denegar',
  },
  // lore:end-mcp
  // lore:staff
  users: {
    title: 'Cuentas',
    manage: 'Administrar cuentas',
    notAllowed: 'No puedes administrar cuentas.',
    create: {
      title: 'Abrir una cuenta',
      name: 'Nombre',
      email: 'Correo electrónico',
      submit: 'Abrir cuenta',
    },
    roles: 'Roles',
    admin: 'Admin',
    member: 'Miembro',
    temporaryPassword: 'Contraseña temporal de {email}, mostrada solo ahora: {password}',
    you: 'tú',
    disabled: 'Desactivada',
    mustChangePassword: 'Aún no eligió una contraseña',
    disable: 'Desactivar',
    enable: 'Activar',
    resetPassword: 'Nueva contraseña temporal',
    more: 'Mostrar más',
    failed: 'No funcionó. Inténtalo de nuevo.',
  },
  // lore:end-staff
}
