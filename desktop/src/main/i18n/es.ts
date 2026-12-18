// What the main process shows outside the window, in Latin American Spanish (es-419), shaped by en.ts. Menu items
// carry the names macOS and Windows give them in Spanish.
import type { MainDictionary } from './en.ts'

export const es: MainDictionary = {
  dialogs: {
    chooseNode: 'Elige el ejecutable de node',
    chooseProject: 'Elige la carpeta de un proyecto: un proyecto Lore, o uno donde instalar Lore',
    chooseExisting: 'Elige la raíz del proyecto donde instalar Lore',
    chooseParent: 'Elige dónde va la carpeta del nuevo proyecto',
    chooseCopy: (company: string) =>
      `Elige tu copia de trabajo de las reglas de ${company}, un clon de su repositorio`,
  },
  menu: {
    about: (app) => `Acerca de ${app}`,
    services: 'Servicios',
    hide: (app) => `Ocultar ${app}`,
    hideOthers: 'Ocultar otros',
    showAll: 'Mostrar todo',
    quitApp: (app) => `Salir de ${app}`,
    file: 'Archivo',
    closeWindow: 'Cerrar ventana',
    exit: () => 'Salir',
    edit: (platform) => (platform === 'darwin' ? 'Edición' : 'Editar'),
    undo: 'Deshacer',
    redo: 'Rehacer',
    cut: 'Cortar',
    copy: 'Copiar',
    paste: 'Pegar',
    pasteAndMatchStyle: 'Pegar con el mismo estilo',
    delete: 'Eliminar',
    selectAll: 'Seleccionar todo',
    view: (platform) => (platform === 'darwin' ? 'Visualización' : 'Ver'),
    reload: 'Volver a cargar',
    forceReload: 'Forzar recarga',
    toggleDevTools: 'Herramientas para desarrolladores',
    resetZoom: 'Tamaño real',
    zoomIn: 'Acercar',
    zoomOut: 'Alejar',
    toggleFullScreen: 'Usar pantalla completa',
    window: 'Ventana',
    minimize: 'Minimizar',
    zoom: 'Zoom',
    front: 'Traer todo al frente',
    close: 'Cerrar',
  },
}
