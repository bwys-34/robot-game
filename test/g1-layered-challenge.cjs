const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/Users/13229/.codex/skills/browser-qa/node_modules/playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const out=path.resolve('work/g1-layered-challenge-a/revised');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const page=await browser.newPage({viewport:{width:1080,height:1800},deviceScaleFactor:2}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto('http://127.0.0.1:8765/demos/g1/drive/');await page.waitForSelector('body[data-ready=true]');
  await page.locator('#camera-toggle').click();await page.waitForTimeout(800);
  await page.locator('#drive-viewer canvas').screenshot({path:path.join(out,'courtyard.png'),scale:'css'});
  await page.locator('#camera-toggle').click();
  await page.locator('#kb-courses').click();assert.equal(await page.locator('[data-challenge]').count(),1);assert.equal(await page.locator('[data-audience]').count(),0);
  assert.match(await page.locator('[data-challenge]').innerText(),/两分钟挑战/);await page.screenshot({scale:'css',path:path.join(out,'challenge-menu.png')});
  await page.locator('[data-challenge=two-minute-driving]').click();await page.locator('#drive-start').click();await page.waitForTimeout(3600);
  await page.waitForFunction(()=>document.getElementById('challenge-live').textContent.includes('剩余'));
  assert.match(await page.locator('#challenge-live').innerText(),/01:59|02:00/);
  await page.screenshot({scale:'css',path:path.join(out,'two-minute-live.png')});
  const scene=await page.evaluate(()=>({canvasPixels:document.querySelector('#drive-viewer canvas').width*document.querySelector('#drive-viewer canvas').height,errors:[],experience:document.body.dataset.experience,id:document.body.dataset.challengeId}));
  assert.equal(scene.experience,'challenge');assert.equal(scene.id,'two-minute-driving');assert(scene.canvasPixels<=1050000);
  await page.locator('#drive-pause').click();const paused=await page.locator('#challenge-live').innerText();await page.waitForTimeout(1000);assert.equal(await page.locator('#challenge-live').innerText(),paused);
  await page.screenshot({scale:'css',path:path.join(out,'two-minute-paused.png')});
  const layouts=[];
  for(const [width,height] of [[1080,1800],[1080,1660],[720,1280],[390,844],[1440,1000]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(360);
    const layout=await page.evaluate(()=>{
      const rect=selector=>document.querySelector(selector).getBoundingClientRect();
      const buttons=rect('#challenge-directions button'),dock=rect('.kb-dock');
      return {width:innerWidth,height:innerHeight,buttonHeight:buttons.height,controlsBottom:rect('#challenge-controls').bottom,dockTop:dock.top,overflow:document.documentElement.scrollWidth-innerWidth};
    });
    layouts.push(layout);
    await page.screenshot({scale:'css',path:path.join(out,'layout-'+width+'-'+height+'.png')});
    assert(layout.controlsBottom<=layout.dockTop+1&&layout.overflow<=1,JSON.stringify(layout));
    if(width===1080)assert(layout.buttonHeight>=72,JSON.stringify(layout));
  }
  assert.deepEqual(errors,[]);
  const report={layouts,passed:true,viewport:{width:1080,height:1800},challengeCards:1,audienceTabs:0,canvasPixels:scene.canvasPixels,pageErrors:errors};fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log('PASS one two-minute challenge beneath existing menu, countdown, canvas budget and paused timer');
 }catch(error){await page.screenshot({scale:'css',path:path.join(out,'failure.png')});console.error(errors,error);process.exitCode=1;}
 finally{await browser.close();}
})();
