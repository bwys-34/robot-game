const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/Users/13229/.codex/skills/browser-qa/node_modules/playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve('work/g1-layered-challenge-a/revised');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1080,height:1800},deviceScaleFactor:2}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.framesDrawn=[];
   for(const proto of [WebGLRenderingContext.prototype,WebGL2RenderingContext.prototype]){
    const original=proto.clear;
    proto.clear=function(mask){
     if(this.canvas===window.driveCanvas&&(mask&this.COLOR_BUFFER_BIT))window.framesDrawn.push(performance.now());
     return original.call(this,mask);
    };
   }
  });
  await page.goto('http://127.0.0.1:8765/demos/g1/drive/?challenge=two-minute-driving');
  await page.waitForSelector('body[data-ready=true]');
  await page.waitForFunction(()=>document.body.dataset.kbSource==='manual');
  await page.click('#drive-start');
  await page.waitForFunction(()=>!document.querySelector('#challenge-directions button').disabled);
  await page.evaluate(()=>{window.driveCanvas=document.querySelector('#drive-viewer canvas');window.framesDrawn.length=0;window.begin=performance.now()});
  await page.keyboard.down('q');
  await page.waitForFunction(()=>{const result=document.querySelector('#challenge-result');return result&&!result.hidden&&result.getClientRects().length&&result.innerText.includes('时间到');},null,{timeout:126000});
  await page.keyboard.up('q');
  const data=await page.evaluate(()=>{
   const t=window.framesDrawn;if(t.length<2)throw new Error("No drive frames sampled");const d=t.slice(1).map((v,i)=>v-t[i]).sort((a,b)=>a-b),duration=t.at(-1)-t[0];
   const seconds=Array.from({length:Math.floor(duration/1000)},(_,i)=>t.filter(v=>Math.floor((v-t[0])/1000)===i).length);
   const canvas=document.querySelector('#drive-viewer canvas');
   return {duration,frames:t.length,averageFps:1000*d.length/duration,minimumFullSecond:Math.min(...seconds),p95:d[Math.floor(d.length*.95)],longFrames:d.filter(v=>v>=100).length,maxInterval:d.at(-1),pixels:canvas.width*canvas.height,result:document.querySelector('#challenge-result-copy').textContent};
  });
  data.environment=browser.version()+' headless 1080×1800 DPR2, continuous Q, WebGL color clears';data.errors=errors;
  data.referencePassed=data.averageFps>=55&&data.p95<=25&&data.longFrames===0;
  const frozen=await page.locator('#map-robot').getAttribute('transform');
  await page.keyboard.down('w');await page.waitForTimeout(550);await page.keyboard.up('w');
  assert.equal(await page.locator('#map-robot').getAttribute('transform'),frozen);
  await page.screenshot({path:path.join(dir,'timeout.png'),scale:'css'});
  await page.click('#challenge-retry');
  await page.waitForSelector('#challenge-result',{state:'hidden'});
  await page.waitForSelector('#drive-start',{state:'visible'});
  assert.match(await page.locator('#challenge-description').innerText(),/路标 1 \/ 11/);
  fs.writeFileSync(path.join(dir,'performance.json'),JSON.stringify(data,null,2));console.log(data);
  assert.match(data.result,/时间到/);assert(data.duration>118000&&data.duration<126000);assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
