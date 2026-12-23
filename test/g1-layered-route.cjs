const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'C:/Users/13229/.codex/skills/browser-qa/node_modules/playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const out=path.resolve('work/g1-layered-challenge-a/revised');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const page=await browser.newPage({viewport:{width:1080,height:1800},deviceScaleFactor:2}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto('http://127.0.0.1:8765/demos/g1/drive/?challenge=two-minute-driving');
  await page.waitForSelector('body[data-ready=true][data-kb-source=manual]');
  await page.click('#drive-start');
  await page.waitForFunction(()=>!document.querySelector('#challenge-speed').disabled);
  await page.click('#challenge-speed');
  await page.waitForFunction(()=>document.querySelector('#challenge-speed').textContent.startsWith('高速'));
  const position=()=>page.evaluate(()=>Object.fromEntries(Object.keys(document.querySelector('#map-robot').dataset).map(k=>[k,Number(document.querySelector('#map-robot').dataset[k])])));
  // Read the existing map markers, using only the keyboard to move and turn.
  async function drive(axis,goal,positive,negative){
   const initial=(await position())[axis],sign=Math.sign(goal-initial);
   if(Math.abs(goal-initial)<.09)return;
   const key=sign>0?positive:negative,coast=axis==='yaw'?.32:.19;
   await page.keyboard.down(key);
   try{
    await page.waitForFunction(({axis,goal,sign,coast})=>
     (goal-Number(document.querySelector('#map-robot').dataset[axis]))*sign<=coast,
     {axis,goal,sign,coast},{timeout:9500});
   }finally{await page.keyboard.up(key);}
   await page.waitForTimeout(640);
  }
  const data=[];
  for(let i=0;i<11;i++){
   const goal=await page.evaluate(()=>{const {x,z}=document.querySelector('#map-target').dataset;return {x:Number(x),z:Number(z)};});
   if(i===9){
    await drive('yaw',Math.PI/2,'q','e');
    const error=Math.PI/2-(await position()).yaw;
    if(Math.abs(error)>.025)await page.keyboard.press(error>0?'q':'e',{delay:Math.abs(error)*1000/1.4});
    await page.waitForTimeout(510);
   }
   if(i<9){
    await drive('x',goal.x,'a','d');
    await drive('z',goal.z+(i===7?.24:0),'w','s');
   }else{
    await drive('x',goal.x,'w','s');
    const drift=goal.z-(await position()).z;
    if(Math.abs(drift)>.12){
     await page.keyboard.press(drift>0?'d':'a',{delay:Math.abs(drift)*1000/.82});
     await page.waitForTimeout(620);
    }
   }
   if(i===10)await page.waitForSelector('#challenge-result',{state:'visible',timeout:3500});
   data.push({target:goal,position:await position(),next:await page.locator('#challenge-description').innerText()});
   if(i<10)assert(data[i].next.includes('路标 '+(i+2)+' / 11'),JSON.stringify(data[i]));
   if([5,7,9,10].includes(i))await page.screenshot({path:path.join(out,'route-'+(i+1)+'.png'),scale:'css'});
  }
  const result=await page.locator('#challenge-result').innerText();
  assert.match(result,/通过全部 11 个路标/);assert.match(result,/碰撞 0 · 倒地 0/);
  await page.click('#challenge-select-other');
  await page.click('.kb-course[data-experience=free]');
  await page.waitForSelector('body[data-experience=free]');
  assert.equal(await page.locator('#challenge-panel').isVisible(),false);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'route.json'),JSON.stringify({data,result,errors},null,2));console.log(result);
 }catch(e){
  await page.screenshot({path:path.join(out,'route-failure.png'),scale:'css'});
  console.error(e,await page.locator('#map-robot').getAttribute('transform'),await page.locator('#challenge-description').innerText(),errors);process.exitCode=1;
 }finally{await browser.close();}
})();
