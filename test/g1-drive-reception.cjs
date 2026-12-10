const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/Users/13229/.codex/skills/browser-qa/node_modules/playwright-core');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const out=process.env.QA_SCREENSHOT_DIR||path.resolve('work/g1-student-qa');
fs.mkdirSync(out,{recursive:true});
const port=process.env.G1_QA_PORT||'8794';
const liveSite=process.env.G1_SITE_URL?.replace(/\/$/,'');
const base=liveSite||'http://127.0.0.1:'+port;
const server=liveSite?null:spawn(process.execPath,['tools/serve.cjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});
const ready=server?new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);}):Promise.resolve();
(async()=>{
 await ready;
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));page.on('response',res=>{if(res.status()>=400&&!res.url().endsWith('/favicon.ico'))errors.push(res.status()+' '+res.url());});
 const shot=name=>page.screenshot({path:path.join(out,name+'.png')});
 async function openWithDelayedLayout(url){
  const layoutAssets=/\/(?:kiosk-b\.js|layout-b-shared\.css)\?/;
  let release;
  const firstPaint=new Promise(resolve=>{release=resolve;});
  await page.route(layoutAssets,async route=>{await firstPaint;await route.continue();});
  try{
   await page.goto(url,{waitUntil:'commit'});
   await page.locator('#g1-layout-status').waitFor({state:'visible'});
   await page.locator('main').waitFor({state:'attached'});
   assert.equal(await page.locator('body>header,body>main').evaluateAll(nodes=>
    nodes.some(node=>node.getClientRects().length&&getComputedStyle(node).visibility==='visible'&&getComputedStyle(node).opacity!=='0')
   ),false,'布局样式和脚本到达前应隐藏旧排版');
  }finally{release();}
  await page.waitForSelector('body[data-g1-layout=ready] .kb-dock');
  await page.unroute(layoutAssets);
 }
 try{
  await openWithDelayedLayout(base+'/demos/g1/');await page.waitForSelector('body[data-kb-panel=observe]');
  await page.locator('[data-family="膝"]').click();assert.match(await page.locator('#view-name').textContent(),/侧面/);
  await page.locator('#student-chain [data-joint=left_hip_pitch_joint]').click();assert.match(await page.locator('#active-part-label').textContent(),/髋/);
  await page.locator('#student-chain-play').click();await page.waitForSelector('#viewer[data-mode=chain]');
  await shot('model');
  await page.locator('#student-frames-entry').click();
  await page.locator('[data-workbench=frames]:not([hidden])').waitFor();
  assert.equal(await page.locator('#discovery-game,#performance-game,.student-nav').count(),0);
  await page.locator('#student-tabs [data-tab=tasks]').click();
  await page.locator('#student-workbench').waitFor();
  assert.equal(await page.locator('#student-target').getAttribute('aria-pressed'),'true');
  await page.locator('#student-task').selectOption('3');
  await page.locator('#student-deviations button').first().click();
  assert.match(await page.locator('#active-part-label').textContent(),/膝/);
  await shot('workbench');
  await page.locator('#student-tabs [data-tab=blocks]').click();
  await page.locator('#student-blocks button').filter({hasText:'双手递物'}).click();
  await page.waitForTimeout(800);
  await page.locator('#student-tabs [data-tab=frames]').click();
  await page.locator('#student-record').click();
  await page.locator('#student-reset').click();
  await page.locator('#student-record').click();
  await page.locator('#student-record').click();
  await page.locator('#student-check').click();
  await page.waitForFunction(()=>document.querySelector('#student-check').textContent==='播放检查');
  await page.locator('#student-save').click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('g1-student-motion-v1')||'[]'));
  assert.equal(saved.length,3,await page.locator('#student-frame-result').textContent());
  await shot('timeline');
  await page.locator('#student-frames button[aria-label="移除第 1 帧"]').click();
  await page.locator('#student-frames button[aria-label="移除第 1 帧"]').click();
  await page.locator('#student-frames button[aria-label="移除第 1 帧"]').click();
  await page.locator('#student-example').click();
  assert((await page.locator('#student-frames [data-unsafe=true]').count())>0);
  assert.match(await page.locator('#student-frame-result').textContent(),/质心越界/);
  await shot('unstable-transition');
  await openWithDelayedLayout(base+'/demos/g1/drive/');await page.waitForSelector('body[data-ready=true]');
  await page.waitForSelector('body[data-kb-source=manual]');
  const [touchGrid,workButton]=await Promise.all([page.locator('.kb-touch-grid').boundingBox(),page.locator('#student-drive-play').boundingBox()]);
  assert(touchGrid.y+touchGrid.height<=workButton.y,JSON.stringify({touchGrid,workButton}));
  await page.locator('#drive-start').click();
  await page.locator('[data-drive-mode=stand]').click();
  await page.locator('#student-drive-play').click();
  assert.match(await page.locator('#student-drive-play').textContent(),/停止/);
  await page.locator('#kb-courses').click();
  await page.locator('button[data-experience=reception]').click();
  await page.waitForSelector('#reception-panel:not([hidden])');
  await page.locator('#drive-start').click();
  await page.waitForTimeout(350);
  assert.equal(await page.locator('#reception-directions button').count(),6);
  const bar=await page.locator('#reception-directions').boundingBox(),dock=await page.locator('.kb-dock').boundingBox();
  assert(bar.y+bar.height<=dock.y,JSON.stringify({bar,dock}));
  const distance=await page.locator('#map-robot').getAttribute('data-z');
  await page.locator('#reception-directions [data-hold=forward]').hover();
  await page.mouse.down();await page.waitForTimeout(400);await page.mouse.up();
  assert.notEqual(await page.locator('#map-robot').getAttribute('data-z'),distance);
  const map=await page.locator('.stage .map-card').boundingBox(),full=await page.locator('#fullscreen').boundingBox();
  assert(map.y>=full.y+full.height,JSON.stringify({map,full}));
  await shot('reception');
  for(const viewport of [{width:1920,height:1080},{width:1920,height:1020},{width:1080,height:1920},{width:1080,height:1800},{width:1440,height:900},{width:390,height:844}]){
    await page.setViewportSize(viewport);await page.goto(base+'/demos/g1/?mode=challenge');
    await page.waitForSelector('body.kb-model[data-ready=true] .kb-dock');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+1));
    assert(await page.locator('.kb-dock [aria-current=step]').isVisible());
    const [viewer,nav]=await Promise.all([page.locator('#viewer').boundingBox(),page.locator('.kb-dock').boundingBox()]);
    assert(viewer.y+viewer.height<=nav.y,JSON.stringify({viewer,nav}));
    await shot('workbench-'+viewport.width+'x'+viewport.height);
    await page.goto(base+'/demos/g1/drive/?experience=reception');
    await page.waitForSelector('body.kb-drive[data-ready=true] .kb-dock');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+1));
    assert(await page.locator('.stage .map-card').isVisible());
    await shot('drive-'+viewport.width+'x'+viewport.height);
  }
  assert.deepEqual(errors,[]);console.log('Edge passed: model selection, chain, workbench, keyframe playback and save, drive import, reception touch and viewport checks.');
 }catch(error){await shot('failure');throw error;}
 finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server?.kill());
