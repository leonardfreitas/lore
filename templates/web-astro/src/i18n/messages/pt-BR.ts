// What the app says in Brazilian Portuguese.
export const ptBR = {
  language: 'Idioma',
  home: {
    title: 'Início',
    // What a search result says about the app: one sentence of your own, in every language.
    description: 'Substitua isto por uma frase que diga a um resultado de busca o que é este app.',
    body: 'Esta página é gerada uma vez, de antemão, e servida como HTML estático, sem React. Tudo o que fica atrás do login roda no navegador.',
    signIn: 'Entrar',
  },
  forms: {
    tryAgainIn: 'Tente de novo em {seconds} segundos.',
    signInAgain: 'Entrar de novo',
    // lore:codes
    code: 'Código',
    sixDigits: 'Digite os 6 dígitos que enviamos',
    sendNewCode: 'Enviar um novo código',
    sendNewCodeIn: 'Enviar um novo código em {seconds}s',
    newCodeSent: 'Um novo código está a caminho. O anterior não vale mais.',
    // lore:end-codes
    cancel: 'Cancelar', // lore:contact
  },
  auth: {
    email: 'E-mail',
    signIn: {
      title: 'Entrar',
      submit: 'Entrar',
      withPassword: 'Entrar com senha',
      withCode: 'Entrar com um código',
      // lore:password
      password: 'Senha',
      // lore:sign-up
      noAccount: 'Não tem conta?',
      signUp: 'Criar conta',
      // lore:end-sign-up
      forgot: 'Esqueceu a senha?', // lore:email
      // lore:end-password
    },
    // lore:sign-up
    signUp: {
      title: 'Criar uma conta',
      name: 'Nome',
      submit: 'Criar conta',
      registered: 'Já tem conta?',
      signIn: 'Entrar',
    },
    // lore:end-sign-up
    // lore:code-sign-in
    code: {
      // lore:email-code
      useEmail: 'Usar e-mail',
      anotherEmail: 'Usar outro e-mail',
      // lore:end-email-code
      // lore:phone-code
      phone: 'Celular',
      phoneHint: 'Um número de celular, com o código do país, como +55 11 91234 5678.',
      phoneRequired: 'Digite o seu celular',
      usePhone: 'Usar um celular',
      anotherNumber: 'Usar outro número',
      // lore:end-phone-code
      send: 'Enviar um código',
      createsAccount: 'Ainda não tem conta? O código cria uma.',
      sentTo: 'Enviamos um código de 6 dígitos para {to}.',
    },
    // lore:end-code-sign-in
    // lore:email
    verifyEmail: {
      title: 'Confirme o seu e-mail',
      sixDigits: 'Digite os 6 dígitos do e-mail',
      sentTo: 'Enviamos um código de 6 dígitos para {email}.',
      submit: 'Confirmar e-mail',
    },
    forgotPassword: {
      title: 'Redefina a sua senha',
      submit: 'Enviar um código de redefinição',
    },
    resetPassword: {
      title: 'Escolha uma nova senha',
      sentTo: 'Se {email} tiver uma conta, um código de 6 dígitos está a caminho.',
      password: 'Nova senha',
      submit: 'Definir a nova senha',
    },
    // lore:end-email
    // lore:social
    social: {
      failed: 'O login não foi concluído. Tente de novo.',
      emailUnverified: 'O e-mail dessa conta não está verificado no provedor.',
      notConfigured: 'Esse login ainda não está configurado.',
      google: 'Continuar com o Google', // lore:google
      // lore:apple
      apple: 'Continuar com a Apple',
      deleted: 'A sua conta foi excluída.',
      // lore:end-apple
    },
    // lore:end-social
    // lore:staff
    temporaryPassword: {
      title: 'Escolha sua senha',
      intro: 'Sua conta tem uma senha temporária. Escolha uma senha sua para continuar.',
      current: 'Senha temporária',
      new: 'Nova senha',
      submit: 'Salvar senha',
    },
    // lore:end-staff
    signOut: 'Sair',
  },
  profile: {
    title: 'Seu perfil',
    loadFailed: 'Não foi possível carregar o seu perfil.',
    displayName: 'Nome de exibição',
    timezone: 'Fuso horário',
    save: 'Salvar',
    // lore:contact
    contact: {
      title: 'Como você entra',
      current: '{channel}: {address}',
      none: 'nenhum ainda',
      send: 'Enviar um código para lá',
      sentTo: 'Se {to} estiver livre, um código de 6 dígitos está a caminho.',
      confirm: 'Confirmar',
      stale: 'Para trocar como você entra, entre de novo antes.',
      // lore:mail
      email: 'E-mail',
      addEmail: 'Adicionar um e-mail',
      changeEmail: 'Trocar o seu e-mail',
      newEmail: 'Novo e-mail',
      // lore:end-mail
      // lore:sms
      phone: 'Celular',
      addPhone: 'Adicionar um celular',
      changePhone: 'Trocar o seu celular',
      newPhone: 'Novo celular',
      // lore:end-sms
    },
    // lore:end-contact
    // lore:password
    password: {
      title: 'Senha',
      current: 'Senha atual',
      new: 'Nova senha',
      submit: 'Trocar a senha',
      changed: 'Sua senha foi trocada, e todas as outras sessões foram encerradas.',
    },
    // lore:end-password
    // lore:self-deletion
    deletion: {
      delete: 'Excluir conta',
      warning: 'Isto exclui a sua conta e tudo o que há nela. Não dá para desfazer.',
      failed: 'Não foi possível excluir a sua conta. Tente de novo.',
      confirm: 'Excluir a minha conta',
      keep: 'Manter a minha conta',
      stale: 'Para excluir a sua conta, entre de novo antes.',
      // lore:apple
      apple: 'A sua conta entra com a Apple. Confirme com a Apple para excluí-la.',
      continueWithApple: 'Continuar com a Apple',
      // lore:end-apple
    },
    // lore:end-self-deletion
  },
  // lore:mcp
  consent: {
    title: 'Permitir acesso',
    expired: 'Este pedido expirou ou já foi respondido. Comece de novo pelo aplicativo.',
    wants: '{client} ({host}) quer agir em seu nome.',
    abilities: 'O que ele poderá fazer',
    sentTo: 'Se você permitir, você será levado a {host}.',
    device:
      'Ele volta para um programa neste dispositivo. Permita só se você começou isto num programa em que confia.',
    failed: 'Não foi possível concluir a autorização. Comece de novo pelo aplicativo.',
    allow: 'Permitir',
    deny: 'Negar',
  },
  // lore:end-mcp
  // lore:staff
  users: {
    title: 'Contas',
    manage: 'Gerenciar contas',
    notAllowed: 'Você não pode gerenciar contas.',
    create: {
      title: 'Abrir uma conta',
      name: 'Nome',
      email: 'E-mail',
      submit: 'Abrir conta',
    },
    roles: 'Cargos',
    admin: 'Admin',
    member: 'Membro',
    temporaryPassword: 'Senha temporária de {email}, mostrada só agora: {password}',
    you: 'você',
    disabled: 'Desativada',
    mustChangePassword: 'Ainda não escolheu uma senha',
    disable: 'Desativar',
    enable: 'Ativar',
    resetPassword: 'Nova senha temporária',
    more: 'Mostrar mais',
    failed: 'Não deu certo. Tente de novo.',
  },
  // lore:end-staff
}
