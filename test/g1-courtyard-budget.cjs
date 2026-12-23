const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/Users/13229/.codex/skills/browser-qa/node_modules/playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const out=path.resolve('work/g1-layered-challenge-a/revised');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const {execFileSync}=require('node:child_process');
 const base=process.env.G1_BASE||'ac53c5b';
 const results={base,browser:browser.version()};
 try{
  for(const version of ['base','candidate']){
   const page=await browser.newPage({viewport:{width:1080,height:1800},deviceScaleFactor:2});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const assets=['index.html','app.js','kiosk-b.js','kiosk-b.css','challenges.css'];
   const stored=new Map(assets.map(name=>[name,version==='base'?execFileSync('git',['show',base+':demos/g1/drive/'+name],{maxBuffer:2e6}):fs.readFileSync(path.join('demos/g1/drive',name))]));
   await page.route('**/demos/g1/drive/**',route=>{
    const name=new URL(route.request().url()).pathname.split('/').pop()||'index.html';
    const contentType=name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html';
    return stored.has(name)?route.fulfill({body:stored.get(name),contentType:contentType+';charset=utf-8'}):route.continue();
   });
   await page.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype;
    const clear=proto.clear;
    let frame;
    proto.clear=function(mask){
     if(this.canvas.parentElement?.id==='drive-viewer'&&(mask&this.COLOR_BUFFER_BIT)&&!this.getParameter(this.FRAMEBUFFER_BINDING)){
      frame=window.frame={calls:0,triangles:0,pixels:this.canvas.width*this.canvas.height};
     }
     return clear.call(this,mask);
    };
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
     const draw=proto[name];
     proto[name]=function(...args){
      if(frame&&this.canvas.parentElement?.id==='drive-viewer'){
       frame.calls++;
       if(args[0]===this.TRIANGLES)frame.triangles+=args[name.includes('Elements')?1:2]/3*(name.endsWith('Instanced')?args[args.length-1]:1);
      }
      return draw.apply(this,args);
     };
    }
   });
   await page.goto('http://127.0.0.1:8765/demos/g1/drive/');
   await page.waitForSelector('body[data-ready=true]');
   await page.waitForTimeout(1600);
   const capture=async name=>{
    const frame=await page.evaluate(()=>window.frame);assert(frame?.calls>0);
    await page.locator('#drive-viewer canvas').screenshot({path:path.join(out,version+'-'+name+'.png'),scale:'css'});
    return frame;
   };
   const lobby=await capture('lobby');
   await page.click('#camera-toggle');await page.waitForTimeout(900);
   const overview=await capture('overview');
   assert.deepEqual(errors,[]);results[version]={lobby,overview};await page.close();
  }
  for(const view of ['lobby','overview']){
   const before=results.base[view],after=results.candidate[view];
   assert.equal(after.pixels,before.pixels);
   assert(after.calls<=before.calls&&after.triangles<=before.triangles,JSON.stringify(results));
  }
  fs.writeFileSync(path.join(out,'budget.json'),JSON.stringify(results,null,2));console.log(results);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
