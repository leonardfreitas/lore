// The interface's words in Latin American Spanish (es-419), shaped by en.ts. Lore's own terms (api, web, monorepo,
// alone, single-tenant, the commands) stay as they are. The user is addressed as "tú", as Apple and Google do in
// es-419; the systems' own names (Finder, Explorador de archivos) are the ones their makers use in Spanish.
import type { Dictionary } from './en.ts'

export const es: Dictionary = {
  common: {
    terminal: 'Terminal',
    showTerminal: 'Mostrar terminal',
    hideTerminal: 'Ocultar terminal',
    copy: 'Copiar',
    copied: 'Copiado',
    cancel: 'Cancelar',
    working: 'Trabajando',
  },
  nav: {
    projects: 'Proyectos',
    newProject: 'Nuevo proyecto',
    installExisting: 'Instalar en proyecto existente',
    thisMachine: 'Esta computadora',
    company: 'Empresa',
    openAProject: 'Abrir un proyecto',
    noneYet: 'Ninguno todavía.',
    language: 'Idioma',
    followSystem: 'Seguir el sistema',
  },
  banner: {
    nodeMissing: 'No se encontró Node en esta computadora, así que nada puede ejecutarse.',
    notReady: (missing) => `No está lista: ${missing}.`,
    seeChecks: 'Ver las verificaciones',
  },
  cli: {
    version: (version) => `Lore ${version}, incluido en esta app desde su repositorio.`,
  },

  loreUpdate: {
    checking: 'Buscando una nueva versión de Lore...',
    current: 'Esta es la versión más reciente.',
    development: (clone) =>
      `Compilada desde una copia de trabajo, ${clone}: actualízala con git y vuelve a compilar la app.`,
    unreachable:
      'GitHub no respondió, así que no se sabe si hay versión nueva. Revisa la conexión y que Git tenga sesión en GitHub.',
    available: (version) =>
      `Salió Lore ${version}. Actualizar la compila mientras esta app sigue abierta.`,
    action: 'Actualizar Lore',
    running: 'Actualizando...',
    runningLabel: 'Actualizando Lore',
    built: (version) => `Lore ${version} está lista. Reinicia para abrirla.`,
    restart: 'Reiniciar',
    failed: 'La actualización falló, y Lore sigue como estaba. La terminal muestra por qué.',
  },

  projects: {
    eyebrow: 'Espacio de trabajo',
    description: 'Cada proyecto aquí sigue las convenciones de su .lore/.',
    addFolder: 'Agregar carpeta',
    emptyTitle: 'Todavía no hay proyectos',
    emptyBefore: 'Crea uno, o agrega una carpeta que contenga un',
    notFound: 'no encontrado',
    open: 'Abrir',
    remove: 'Quitar',
    adoptable: (path) => `${path} todavía no tiene Lore.`,
    adoptHere: 'Instalar Lore aquí',
    learn: 'Aprender',
    learning: 'Aprendiendo…',
    learnTitle: 'Lo que decidieron los proyectos',
    learnHint: (names, clone) =>
      `Se leyó el .context/ de ${names} y quedó registrado en learned.json. Pega esto en un asistente, en una sesión abierta en el clon de Lore, ${clone}.`,
    learnNothing: 'Nada nuevo en .context/ desde el último learn.',
  },
  company: {
    screen: 'Empresa',
    fetching: 'Buscando las reglas de la empresa…',
    none: 'Ninguna empresa por defecto en esta computadora. Define una en una terminal:',
    rules: 'Reglas',
    noRules: 'Ninguna regla propia aún: valen las de Lore.',
    replaces: 'reemplaza la de Lore',
    added: 'propia',
    decisions: 'Decisiones',
    noDecisions: 'Ninguna decisión aún.',
    propose: 'Proponer una decisión',
    proposeHint:
      'Escrita en tu copia de trabajo, en una rama propia, con un prompt para que tu asistente cambie las reglas allí. El push y el pull request son tuyos.',
    noCopy: 'Ninguna copia de trabajo del repositorio de la empresa elegida aún.',
    chooseCopy: 'Elegir copia de trabajo',
    changeCopy: 'Cambiar',
    title: 'Título',
    titlePlaceholder: 'Paginación por cursor',
    decided: 'Qué se decidió',
    options: 'Opciones consideradas',
    why: 'Por qué',
    rulesChanged: 'Reglas que cambia',
    rulesChangedHint:
      'Una por línea, dentro de .lore/company/, como defaults/api/pagination.md. Vacío, el asistente las elige.',
    proposeButton: 'Proponer',
    proposing: 'Proponiendo…',
    proposed: (file: string, branch: string) => `Escribió ${file}, con commit en ${branch}.`,
    promptTitle: 'Cambiar las reglas',
    another: 'Proponer otra',
    promptHint: (copy: string) =>
      `Pega esto en un asistente en una sesión abierta en ${copy}. Cambia las reglas en la misma rama.`,
    projects: 'Proyectos',
    noProjects: 'La empresa aún no lista ningún proyecto.',
    notHere: 'no está en esta computadora',
    presets: 'Presets',
    noPresets: 'Ningún preset aún.',
  },
  check: {
    title: 'Check',
    hint: 'Lo que lore check encuentra: un archivo de Lore editado a mano lo reprueba; el resto solo se avisa.',
    checking: 'Comprobando…',
    again: 'Comprobar de nuevo',
    clean: 'Nada que señalar: .lore/ está como Lore lo escribió.',
    company: (name: string) => `Sigue las reglas de ${name}`,
    exceptionsTitle: 'Excepciones',
    failed: 'check falló',
    edited: 'editado a mano',
    behind: (count: number) => `${count} atrás`,
    exceptions: (count: number) => (count === 1 ? '1 excepción' : `${count} excepciones`),
    notListed: 'no listado',
  },
  project: {
    eyebrow: 'Proyectos /',
    eyebrowMissing: 'Proyecto',
    missingTitle: 'Fuera de la lista',
    missingBody: 'Este proyecto ya no está en la lista.',
    back: 'Volver a los proyectos',
    conventions: 'Convenciones',
    fileManager: (platform: string) =>
      platform === 'darwin'
        ? 'Finder'
        : platform === 'win32'
          ? 'Explorador de archivos'
          : 'Archivos',
    apps: 'Apps',
    addApp: 'Añadir app',
    addAppType: 'Tipo',
    addAppFramework: 'Framework',
    addAppName: 'Nombre',
    addAppHint:
      'Vacío, la app lleva el nombre de su tipo. Recibe el siguiente puerto libre y su propio script de pnpm.',
    addAppConfirm: 'Añadir',
    adding: 'Añadiendo…',
    addingLabel: 'Añadiendo la app',
    madeBefore: (version) => `hecho antes de Lore ${version}`,
    base: 'base',
    adopted: 'adoptado',
    adoptedTitle: 'Hecho antes de Lore: su asistente lo lleva a las convenciones con cada pedido.',
    promptAgain: 'Prompt para empezar un asistente',
    madeBeforeTitle: (since, current) =>
      `Lore registra su versión desde la ${since}; esta app usa la ${current}.`,
    older: (made, current) => `Lore ${made} · esta app usa la ${current}`,
    olderTitle: (made) => `Las plantillas y convenciones pueden haber cambiado desde la ${made}.`,
    made: (version) => `Lore ${version}`,
  },
  git: {
    detached: 'sin rama',
    changes: (count) => `${count} ${count === 1 ? 'cambio' : 'cambios'}`,
  },
  newProject: {
    description:
      'Cada pregunta que haría la CLI, respondida aquí. El código y su .lore/ llegan juntos.',
    where: 'Dónde va',
    name: 'Nombre',
    nameHint: 'En minúsculas, con guiones.',
    folder: 'Carpeta',
    chooseFolder: 'Elige una carpeta…',
    what: 'Qué incluye',
    types: {
      api: 'Una API HTTP, con inicio de sesión y base de datos',
      web: 'Una app en el navegador, con inicio de sesión',
      mobile: 'Una app de Expo para iOS y Android',
      worker: 'El trabajo programado de la API, en AWS Lambda o en un servidor propio',
    },
    framework: 'Framework web',
    frameworkHint: 'El mismo inicio de sesión en todos; se elige según para qué sirve la app web.',
    frameworks: {
      vite: {
        label: 'Vite + React',
        hint: 'Una app detrás de un inicio de sesión, la más rápida de desarrollar; sin SEO',
      },
      next: {
        label: 'Next.js',
        hint: 'SEO y una app completa: páginas públicas renderizadas en el servidor, React en todo',
      },
      astro: {
        label: 'Astro + React',
        hint: 'Contenido primero, como un blog, documentación o marketing, con poco JavaScript',
      },
    },
    shaped: 'Cómo se organiza',
    shape: 'Forma',
    severalTypes: 'Varias apps siempre forman un workspace.',
    advanced: 'Opciones avanzadas',
    advancedHint:
      'Cambia el nombre de una app, o añade otra app web en cualquier framework. Cada nombre es su carpeta en apps/, su paquete y su script de pnpm.',
    appName: (type: string) => `Nombre de la app ${type}`,
    addApp: (type: string) => `Añadir ${type}`,
    removeApp: 'Quitar esta app',
    company: 'Empresa',
    companyFetching: 'Buscando las reglas de la empresa…',
    companyFollow: 'Reglas',
    companyDefault: 'Empresa por defecto',
    companyNone: 'Ninguna empresa',
    companyHint: 'El proyecto sigue las reglas de la empresa, en el commit de abajo.',
    companyNoneHint: 'El proyecto sigue solo las reglas de Lore.',
    preset: 'Preset',
    presetNone: 'Ninguno',
    presetHint: 'Rellena las respuestas de abajo; cualquiera aún puede cambiar.',
    presetLeft: (apps: string) =>
      `El preset también tiene ${apps}, que este formulario no crea: añádelo al proyecto después.`,
    tenancy: 'Tenancy',
    languages: 'Idiomas',
    languagesHint:
      'Un idioma escribe sus textos donde se muestran; varios los guardan en mensajes, un archivo por idioma.',
    language: 'Idioma',
    baseLanguage: 'Idioma base',
    baseLanguageHint:
      'Con el que se comparan los demás, y el que se habla cuando ninguno de los de la persona encaja.',
    otherLanguages: 'Otros idiomas',
    otherLanguagesHint:
      'Ninguno marcado es solo la base por ahora: otro idioma después es un archivo y su traducción.',
    mcp: 'Permitir que los asistentes de IA usen la API por MCP, con la sesión del usuario.',
    accountsTitle: 'Cuentas',
    accountsSelf: 'Cada persona',
    accountsStaff: 'El equipo',
    accounts: {
      self: 'Cada persona abre su propia cuenta, al registrarse o al iniciar sesión por primera vez.',
      staff:
        'El equipo abre todas las cuentas, con una contraseña temporal: sin registro, solo inicio de sesión con contraseña, roles y un comando para el primer admin.',
    },
    signInTitle: 'Inicio de sesión',
    signIn: 'Cómo entran las personas en su cuenta. Marca una o más.',
    signInNone: 'Marca al menos una forma de iniciar sesión.',
    methods: {
      password: {
        label: 'Contraseña',
        hint: 'Un correo y una contraseña, elegida al registrarse.',
      },
      'email-code': {
        label: 'Código por correo',
        hint: 'Un código de 6 dígitos enviado por correo; el primero crea la cuenta.',
      },
      'phone-code': {
        label: 'Código por SMS',
        hint: 'Un código de 6 dígitos enviado por SMS; en producción necesita un proveedor de SMS de pago.',
      },
    },
    emailTitle: 'Correo electrónico',
    email:
      'Verificar direcciones de correo y restablecer contraseñas, con un código que envía la API.',
    socialTitle: 'Inicio de sesión social',
    social:
      'Iniciar sesión con un proveedor, además de las formas de arriba. Si no marcas ninguno, no hay ninguno.',
    providers: { google: 'Google', apple: 'Apple' },
    createdWithWarnings: (name: string) =>
      `Se creó ${name}. Lee lo que advierte Lore antes de continuar:`,
    continue: 'Ir a los proyectos',
    create: 'Crear proyecto',
    creating: 'Creando…',
    preparing: 'Instalando dependencias y preparando el proyecto; esto tarda un rato.',
    creatingLabel: 'Creando el proyecto',
  },
  adopt: {
    title: 'Instalar en proyecto existente',
    description:
      'Lore escribe sus convenciones en el proyecto y no cambia código. Desde entonces, su asistente lleva el proyecto hacia ellas, un pedido a la vez.',
    folder: 'Carpeta del proyecto',
    reading: 'Leyendo el proyecto…',
    found: 'Lo que Lore encontró',
    foundHint: 'Corrige lo que esté mal; cada app queda en la carpeta donde se encontró.',
    foundNone: 'No se reconoció ninguna app api, web o mobile. Elige lo que tiene el proyecto.',
    namesHint:
      'Cómo las convenciones llaman a cada app. Cada una queda en la carpeta donde se encontró; un nombre igual al de una app encontrada toma su carpeta.',
    conventions: 'Estas respuestas eligen qué convenciones aplican; nada en el código cambia.',
    install: 'Instalar Lore',
    installing: 'Instalando…',
    done: (name) => `Las convenciones de Lore están en ${name}.`,
    promptTitle: 'Empieza con tu asistente',
    promptHint:
      'Pega esto en tu asistente, en este proyecto. Compara el proyecto con las convenciones y no cambia código.',
    openProject: 'Abrir el proyecto',
    chooseAnother: 'Elegir otra carpeta',
  },
  upgrade: {
    available: (made, current) =>
      `Lore ${made} escribió este proyecto, y esta app usa ${current}. Actualizar renueva su .lore/ y escribe lo que cambió en su código, para que su asistente lo aplique, en un commit en una rama propia.`,
    action: (version) => `Actualizar a ${version}`,
    running: 'Actualizando…',
    runningLabel:
      'Generando el proyecto en ambas versiones; la más antigua viene de su tag en el clon de Lore',
    upToDate: (version) => `Este proyecto ya está en Lore ${version}.`,
    done: (from, to, branch, context, code) =>
      `Actualizado de Lore ${from} a ${to} en la rama ${branch}: cambiaron ${context} convenciones${code === undefined ? '' : `, ${code} archivos en code.patch`}.`,
    promptTitle: 'Aplica la actualización',
    promptHint:
      'Pega esto en tu asistente, en este proyecto. Trabaja a partir del informe en .lore/sync/.',
    promptAgain: 'Prompt de la última actualización',
  },
  machine: {
    description: 'Cada verificación viene de la CLI; el Desktop no tiene una lista propia.',
    cli: 'Lore CLI',
    tools: 'Herramientas',
    ready: 'Lista',
    notReady: 'No está lista',
    checking: 'Verificando…',
    nodeMissing:
      'No se encontró Node. Instala Node 22.23.4 o posterior y vuelve a abrir Lore Desktop, o elige dónde está.',
    chooseNode: 'Elegir Node…',
    pathProblem:
      'Windows no entregó el PATH del registro, así que una herramienta marcada como faltante abajo podría estar instalada. Vuelve a abrir Lore Desktop para intentarlo de nuevo.',
    notNode: 'Ese archivo no se ejecuta como Node. Elige el ejecutable de node en sí.',
    nodeAt: 'en',
    optional: 'opcional',
    fix: 'Corrige lo que está marcado con una cruz antes de crear un proyecto.',
  },
  docs: {
    openInEditor: 'Abrir en el editor',
  },
  palette: {
    label: 'Comandos',
    close: 'Cerrar comandos',
    placeholder: 'Ve a un proyecto o a una pantalla…',
    nothing: 'No hay coincidencias.',
    openProject: 'Abrir proyecto',
  },
}
