// 用 Electron 离屏渲染截图（用于验收 UI 与 README 配图）
// M1 起：截图走和真实 App 相同的只读通道（preload + wb:loadVault），因此截到的是真实 Obsidian 库数据。
// 想截演示数据（浏览器模式）：SHOT_DEMO=1 node_modules/.bin/electron scripts/screenshot.cjs
const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const fs = require('fs')
const os = require('os')

const BASE = process.env.SHOT_BASE || 'http://localhost:4173'
const OUT = process.env.SHOT_OUT || path.join(__dirname, '..', 'screenshots')
const VAULT = process.env.WB_VAULT || path.join(os.homedir(), 'Documents/Obsidian/网球🎾教学')
const USE_VAULT = process.env.SHOT_DEMO !== '1'
app.commandLine.appendSwitch('no-sandbox')
app.commandLine.appendSwitch('disable-gpu')
app.disableHardwareAcceleration()

const rawArgs = process.argv.slice(2).filter((a) => !a.startsWith('-'))
const targets = (rawArgs.length ? rawArgs : ['home=home']).map((arg) => {
  const i = arg.indexOf('=')
  const name = arg.slice(0, i); let rest = arg.slice(i + 1)
  let w = 1440, h = 960
  const parts = rest.split('=')
  if (parts.length >= 3 && /^\d+$/.test(parts[parts.length - 1]) && /^\d+$/.test(parts[parts.length - 2])) {
    h = Number(parts.pop()); w = Number(parts.pop()); rest = parts.join('=')
  }
  const [pagePath, query = ''] = rest.split('?')
  return { name, path: pagePath, query, w, h }
})

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  if (USE_VAULT) {
    let readVault
    try {
      readVault = require('../electron/vault.cjs').readVault
    } catch (e) { console.error('cannot load vault reader', e) }
    ipcMain.handle('wb:info', () => ({ version: '1.3.0', electron: process.versions.electron, vaultPath: VAULT, vaultExists: true }))
    ipcMain.handle('wb:loadVault', () => {
      try {
        if (!readVault || !fs.existsSync(VAULT)) return { ok: false, error: `库目录不存在：${VAULT}` }
        return { ok: true, readOnly: true, dataset: readVault(VAULT) }
      } catch (e) {
        return { ok: false, error: String((e && e.message) || e) }
      }
    })
  }
  for (const t of targets) {
    const win = new BrowserWindow({
      width: t.w, height: t.h, show: false, backgroundColor: '#F5F5F3',
      webPreferences: {
        offscreen: true,
        contextIsolation: true,
        preload: USE_VAULT ? path.join(__dirname, '..', 'electron', 'preload.cjs') : undefined,
      },
    })
    const url = t.query ? `${BASE}/${t.path}?${t.query}#${t.path}` : `${BASE}/#${t.path}`
    await win.loadURL(url)
    await new Promise((r) => setTimeout(r, 1400))
    const img = await win.webContents.capturePage()
    const file = path.join(OUT, `${t.name}.png`)
    fs.writeFileSync(file, img.toPNG())
    console.log('saved', file, img.getSize())
    win.destroy()
  }
  app.quit()
})
