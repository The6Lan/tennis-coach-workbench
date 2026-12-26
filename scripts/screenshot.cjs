// 用 Electron 离屏渲染截图（用于验收 UI 与 README 配图）
const { app, BrowserWindow } = require('electron')
const path = require('path')
const fs = require('fs')

const BASE = process.env.SHOT_BASE || 'http://localhost:4173'
const OUT = process.env.SHOT_OUT || path.join(__dirname, '..', 'screenshots')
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
  const [path, query = ''] = rest.split('?')
  return { name, path, query, w, h }
})

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  for (const t of targets) {
    const win = new BrowserWindow({
      width: t.w, height: t.h, show: false, backgroundColor: '#F2EFE6',
      webPreferences: { offscreen: true, contextIsolation: true },
    })
    const url = t.query ? `${BASE}/${t.path}?${t.query}#${t.path}` : `${BASE}/#${t.path}`
    await win.loadURL(url)
    await new Promise((r) => setTimeout(r, 1300))
    const img = await win.webContents.capturePage()
    const file = path.join(OUT, `${t.name}.png`)
    fs.writeFileSync(file, img.toPNG())
    console.log('saved', file, img.getSize())
    win.destroy()
  }
  app.quit()
})
