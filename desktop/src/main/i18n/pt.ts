// What the main process shows outside the window, in Brazilian Portuguese, shaped by en.ts. Menu items carry the
// names macOS and Windows give them in Portuguese.
import type { MainDictionary } from './en.ts'

export const pt: MainDictionary = {
  dialogs: {
    chooseNode: 'Escolha o executável do node',
    chooseProject: 'Escolha a pasta de um projeto: um projeto Lore, ou um para instalar o Lore',
    chooseExisting: 'Escolha a raiz do projeto onde instalar o Lore',
    chooseParent: 'Escolha onde fica a pasta do novo projeto',
    chooseCopy: (company: string) =>
      `Escolha sua cópia de trabalho das regras de ${company}, um clone do repositório`,
  },
  menu: {
    about: (app) => `Sobre o ${app}`,
    services: 'Serviços',
    hide: (app) => `Ocultar ${app}`,
    hideOthers: 'Ocultar Outros',
    showAll: 'Mostrar Tudo',
    quitApp: (app) => `Encerrar ${app}`,
    file: 'Arquivo',
    closeWindow: 'Fechar Janela',
    exit: () => 'Sair',
    edit: () => 'Editar',
    undo: 'Desfazer',
    redo: 'Refazer',
    cut: 'Recortar',
    copy: 'Copiar',
    paste: 'Colar',
    pasteAndMatchStyle: 'Colar com o Mesmo Estilo',
    delete: 'Apagar',
    selectAll: 'Selecionar Tudo',
    view: (platform) => (platform === 'darwin' ? 'Visualizar' : 'Exibir'),
    reload: 'Recarregar',
    forceReload: 'Forçar Recarregamento',
    toggleDevTools: 'Ferramentas do Desenvolvedor',
    resetZoom: 'Tamanho Real',
    zoomIn: 'Ampliar',
    zoomOut: 'Reduzir',
    toggleFullScreen: 'Tela Cheia',
    window: 'Janela',
    minimize: 'Minimizar',
    zoom: 'Zoom',
    front: 'Trazer Todas para a Frente',
    close: 'Fechar',
  },
}
