// 用 Electron 离屏渲染截图（用于验收 UI 与 README 配图）
const { app, BrowserWindow } = require('electron')
const path = require('path')
const fs = require('fs')

const BASE = process.env.SHOT_BASE || 'http://localhost:4173'
const OUT = process.env.SHOT_OUT || path.join(__dirname, '..', 'screenshots')
app.commandLine.appendSwitch('no-sandbox')
app.commandLine.appendSwitch('disable-gpu')
app.disableHardwareAcceleration()

const targets = (process.argv.slice(2).filter((a) => !a.startsWith('-')).length ? process.argv.slice(2).filter((a) => !a.startsWith('-')) : ['home']).map((a) => {
  const [name, hash = name, w = '1440', h = '960'] = a.split('=')
  return { name, hash, w: Number(w), h: Number(h) }
})

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  for (const t of targets) {
    const win = new BrowserWindow({
      width: t.w, height: t.h, show: false, backgroundColor: '#F2EFE6',
      webPreferences: { offscreen: true, contextIsolation: true },
    })
    await win.loadURL(`${BASE}/#${t.hash}`)
    await new Promise((r) => setTimeout(r, 1300))
    const img = await win.webContents.capturePage()
    const file = path.join(OUT, `${t.name}.png`)
    fs.writeFileSync(file, img.toPNG())
    console.log('saved', file, img.getSize())
    win.destroy()
  }
  app.quit()
})
