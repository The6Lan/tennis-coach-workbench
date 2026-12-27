const { app, BrowserWindow, ipcMain, shell, dialog, Menu } = require('electron')
const path = require('path')
const fs = require('fs')
const os = require('os')
const { readVault } = require('./vault.cjs')
const llm = require('./llm.cjs')
const video = require('./video.cjs')
const skills = require('./skills.cjs')

const DEFAULT_VAULT = path.join(os.homedir(), 'Documents/Obsidian/网球🎾教学')
let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1180,
    minHeight: 740,
    backgroundColor: '#F2EFE6',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 18, y: 17 },
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  if (process.env.WB_DEV === '1') {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  mainWindow.once('ready-to-show', () => mainWindow.show())
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

app.whenReady().then(() => {
  if (process.platform === 'darwin') Menu.setApplicationMenu(null)
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

let vaultPath = DEFAULT_VAULT

ipcMain.handle('wb:info', () => ({
  version: app.getVersion(),
  electron: process.versions.electron,
  vaultPath,
  vaultExists: fs.existsSync(vaultPath),
}))

// M1：只读读取 Obsidian 教学库（绝不写入）
ipcMain.handle('wb:loadVault', () => {
  try {
    if (!fs.existsSync(vaultPath)) return { ok: false, error: `库目录不存在：${vaultPath}` }
    const dataset = readVault(vaultPath)
    return { ok: true, readOnly: true, dataset }
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) }
  }
})

ipcMain.handle('wb:openVault', async () => {
  if (!fs.existsSync(vaultPath)) return { ok: false, error: '目录不存在' }
  await shell.openPath(vaultPath)
  return { ok: true }
})

ipcMain.handle('wb:chooseVault', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: '选择 Obsidian 库目录',
    properties: ['openDirectory', 'createDirectory'],
  })
  if (!res.canceled && res.filePaths[0]) {
    vaultPath = res.filePaths[0]
    return { ok: true, vaultPath, vaultExists: fs.existsSync(vaultPath) }
  }
  return { ok: false }
})

ipcMain.handle('wb:closeSelf', (e) => {
  const win = BrowserWindow.fromWebContents(e.sender)
  if (win) win.close()
  return { ok: true }
})

ipcMain.handle('wb:openReviewWindow', () => {
  const win = new BrowserWindow({
    width: 760,
    height: 860,
    minWidth: 680,
    minHeight: 720,
    backgroundColor: '#F2EFE6',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 18, y: 17 },
    title: '待复核',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  if (process.env.WB_DEV === '1') win.loadURL('http://localhost:5173/#review')
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: 'review' })
  win.once('ready-to-show', () => win.show())
  return { ok: true }
})


/* ------------------------------ 视频转化模块（v1.5） ------------------------------ */
const wrap = (fn) => async (...args) => {
  try {
    const r = await fn(...args)
    return r && typeof r === 'object' && 'ok' in r ? r : { ok: true, data: r }
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) }
  }
}

ipcMain.handle('wb:skillsStatus', async () => {
  try {
    return await skills.status()
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) }
  }
}))

ipcMain.handle('wb:videoStart', wrap(async () => {
  const r = await video.ensureServer()
  if (!r.ok) return { ok: false, error: r.error || '视频服务启动失败' }
  return { ok: true, owned: r.owned, base: `http://127.0.0.1:8765` }
}))
ipcMain.handle('wb:videoList', wrap(async () => {
  const st = await video.ensureServer()
  if (!st.ok) return { ok: false, error: st.error }
  const jobs = await video.listJobs()
  return { ok: true, jobs }
}))
ipcMain.handle('wb:videoCreate', wrap(async (_e, text) => {
  const st = await video.ensureServer()
  if (!st.ok) return { ok: false, error: st.error }
  const r = await video.createJobs(text)
  return { ok: true, ids: (r && r.ids) || [] }
}))
ipcMain.handle('wb:videoJob', wrap(async (_e, id) => {
  const job = await video.getJob(id)
  return { ok: true, job }
}))
ipcMain.handle('wb:videoRetry', wrap(async (_e, id) => {
  await video.retryJob(id)
  return { ok: true }
}))
ipcMain.handle('wb:videoPreview', wrap(async (_e, id) => {
  const r = await video.previewJob(id)
  return { ok: true, ...r }
}))
ipcMain.handle('wb:videoLoadCandidates', wrap(async (_e, id) => ({ ok: true, cards: video.loadCandidates(id) })))
ipcMain.handle('wb:videoSaveCandidates', wrap(async (_e, payload) => {
  video.saveCandidates(payload.id, payload.cards || [])
  return { ok: true }
}))
ipcMain.handle('wb:videoCandidates', wrap(async (_e, payload) => {
  const r = await video.generateCandidates(payload || {})
  return r
}))
ipcMain.handle('wb:videoEdit', wrap(async (_e, payload) => {
  const r = await video.editDraft(payload || {})
  return r
}))
ipcMain.handle('wb:videoArchive', wrap(async (_e, payload) => {
  const r = await video.archiveVideo({ ...(payload || {}), vaultPath })
  return r
}))
ipcMain.handle('wb:llmStatus', () => ({ ok: true, ...llm.status() }))
ipcMain.handle('wb:openPath', async (_e, target) => {
  if (!target || !fs.existsSync(target)) return { ok: false, error: '文件不存在' }
  const err = await shell.openPath(target)
  return err ? { ok: false, error: String(err) } : { ok: true }
})
ipcMain.handle('wb:revealPath', async (_e, target) => {
  if (!target || !fs.existsSync(target)) return { ok: false, error: '文件不存在' }
  shell.showItemInFolder(target)
  return { ok: true }
})

app.on('before-quit', () => { try { video.dispose() } catch { /* ignore */ } })
