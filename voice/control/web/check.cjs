const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const pageURL=pathToFileURL(path.join(__dirname,'preview.html')).href;
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME});
 try{
  const errors=[],requests=[];
  for(const width of [1200,375]){
   const page=await browser.newPage({viewport:{width,height:850},hasTouch:width<500,isMobile:width<500});
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith('file:'))requests.push(r.url());});
   await page.goto(pageURL);
   assert.equal(await page.locator('call-ledger').evaluate(el=>!!el.shadowRoot),true,'ledger viewer needs a functioning shadow root');
   const host=page.locator('call-ledger');
   await host.getByRole('button',{name:/Handoff commits/}).click();
   assert.match(await host.locator('[data-status]').innerText(),/unobserved/i);
   await host.getByRole('button',{name:/Reconcile handoff/}).click();
   assert.match(await host.locator('[data-status]').innerText(),/observed/i);
   await host.getByLabel('Revoke follow-up after approval').check();
   await host.getByRole('button',{name:/Follow-up authorization/}).click();
   assert.match(await host.locator('[data-status]').innerText(),/blocked/i);
   await host.getByLabel('Revoke follow-up after approval').uncheck();
   await host.getByRole('button',{name:'Play trace'}).click();
   const before=await host.locator('svg').innerHTML();
   await page.waitForTimeout(420);
   assert.notEqual(await host.locator('svg').innerHTML(),before);
   await host.getByRole('button',{name:'Pause'}).click();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   await host.getByRole('button',{name:/Delivery callback/}).click();
   assert.match(await host.locator('[data-status]').innerText(),/delivered/i);
   await page.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('PASS desktop and 375px mobile: timing motion; commit, recovery, revoke, and delivery outcomes; no script errors or network');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
