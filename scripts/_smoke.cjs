const { app, BrowserWindow } = require('electron')
app.commandLine.appendSwitch('no-sandbox'); app.commandLine.appendSwitch('disable-gpu'); app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 1000, show: false, webPreferences: { offscreen: true } })
  try {
    await win.loadURL('http://localhost:4173/#library')
    await new Promise(r => setTimeout(r, 900))
    const r1 = await win.webContents.executeJavaScript(`(function(){
      const navReview = !!Array.from(document.querySelectorAll('.nav-item')).find(b => b.textContent.includes('待复核'));
      const segs = document.querySelectorAll('.rb-seg');
      const title = segs[4] && segs[4].title;
      segs[4] && segs[4].click();
      return new Promise(res => setTimeout(() => {
        const rcTitle = document.querySelector('.rc-title');
        res(JSON.stringify({ navReview, segCount: segs.length, segTitle: title, reviewTitle: rcTitle && rcTitle.textContent }));
      }, 400));
    })()`)
    console.log('SMOKE_A', r1)
    // back -> library, then detail-card button
    const r2 = await win.webContents.executeJavaScript(`(function(){
      const back = document.querySelector('.review-back'); if (back) back.click();
      return new Promise(res => setTimeout(() => {
        const bannerStill = !!document.querySelector('.review-banner');
        const btn = document.querySelector('.ld-foot .btn');
        const dtitle = document.querySelector('.ld-title') && document.querySelector('.ld-title').textContent;
        btn && btn.click();
        setTimeout(() => {
          res(JSON.stringify({ bannerStill, detail: dtitle, reviewTitleAfterDetail: document.querySelector('.rc-title') && document.querySelector('.rc-title').textContent }));
        }, 400);
      }, 350));
    })()`)
    console.log('SMOKE_B', r2)
  } catch (e) { console.log('SMOKE_ERR', String(e).slice(0, 300)) }
  app.quit()
})
