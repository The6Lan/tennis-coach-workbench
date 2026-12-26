const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('workbench', {
  info: () => ipcRenderer.invoke('wb:info'),
  openVault: () => ipcRenderer.invoke('wb:openVault'),
  chooseVault: () => ipcRenderer.invoke('wb:chooseVault'),
  openReviewWindow: () => ipcRenderer.invoke('wb:openReviewWindow'),
  closeSelf: () => ipcRenderer.invoke('wb:closeSelf'),
})
