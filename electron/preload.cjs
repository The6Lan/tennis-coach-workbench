const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('workbench', {
  info: () => ipcRenderer.invoke('wb:info'),
  loadVault: () => ipcRenderer.invoke('wb:loadVault'),
  openVault: () => ipcRenderer.invoke('wb:openVault'),
  chooseVault: () => ipcRenderer.invoke('wb:chooseVault'),
  openReviewWindow: () => ipcRenderer.invoke('wb:openReviewWindow'),
  closeSelf: () => ipcRenderer.invoke('wb:closeSelf'),
  // 视频转化模块
  videoStart: () => ipcRenderer.invoke('wb:videoStart'),
  videoList: () => ipcRenderer.invoke('wb:videoList'),
  videoCreate: (text) => ipcRenderer.invoke('wb:videoCreate', text),
  videoJob: (id) => ipcRenderer.invoke('wb:videoJob', id),
  videoRetry: (id) => ipcRenderer.invoke('wb:videoRetry', id),
  videoPreview: (id) => ipcRenderer.invoke('wb:videoPreview', id),
  videoLoadCandidates: (id) => ipcRenderer.invoke('wb:videoLoadCandidates', id),
  videoSaveCandidates: (payload) => ipcRenderer.invoke('wb:videoSaveCandidates', payload),
  videoCandidates: (payload) => ipcRenderer.invoke('wb:videoCandidates', payload),
  videoEdit: (payload) => ipcRenderer.invoke('wb:videoEdit', payload),
  videoArchive: (payload) => ipcRenderer.invoke('wb:videoArchive', payload),
  llmStatus: () => ipcRenderer.invoke('wb:llmStatus'),
  skillsStatus: () => ipcRenderer.invoke('wb:skillsStatus'),
  openPath: (p) => ipcRenderer.invoke('wb:openPath', p),
  revealPath: (p) => ipcRenderer.invoke('wb:revealPath', p),
})
