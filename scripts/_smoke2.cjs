const { app, BrowserWindow } = require('electron')
app.commandLine.appendSwitch('no-sandbox'); app.commandLine.appendSwitch('disable-gpu'); app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1280, height: 900, show: false, webPreferences: { offscreen: true } })
  try {
    await win.loadURL('http://localhost:4173/#home')
    await new Promise(r => setTimeout(r, 1000))
    const r = await win.webContents.executeJavaScript(`(function(){
      const nav = Array.from(document.querySelectorAll('.nav-item')).find(b=>b.textContent.includes('待复核'));
      if (!nav) return Promise.resolve('NO_NAV ' + document.body.innerText.slice(0,80));
      nav.click();
      return new Promise(res=>setTimeout(()=>{
        const back = document.querySelector('.review-back');
        const hasBack = !!back, inShell = !!document.querySelector('.sidebar');
        if (back) back.click();
        setTimeout(()=>res(JSON.stringify({ hasBack, inShell, backToHome: !!document.querySelector('.hv-greet'), hash: location.hash })),250);
      },350));
    })()`)
    console.log('SMOKE2', r)
  } catch (e) { console.log('SMOKE2_ERR', String(e).slice(0,300)) }
  app.quit()
})
