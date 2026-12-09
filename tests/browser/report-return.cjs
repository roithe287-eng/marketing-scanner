// Run against a running scanner. Only the access and analysis responses are fixtures.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.SCANNER_PLAYWRIGHT_MODULE||'playwright');
require('tsx/cjs');
const {richReport}=require('../fixtures/rich-report.ts');

async function verify(browser,width,report){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  try{
    await page.route('**/api/access',r=>r.fulfill({json:{kind:'internal'}}));
    await page.route('**/api/analyze',r=>r.fulfill({json:{...report,_hasCompetitor:false}}));
    await page.goto(process.env.SCANNER_TEST_ORIGIN||'http://127.0.0.1:3000');
    await page.getByRole('link',{name:'보관함·이용 현황'}).waitFor();
    const url=page.getByRole('textbox',{name:'분석할 웹사이트 URL'});
    await url.fill(report.url);await url.press('Enter');
    const section=page.locator('[data-report-panel]').filter({has:page.locator('.report-evidence-details')});
    const id=await section.getAttribute('id');
    const back=page.getByRole('button',{name:'이전 영역으로 돌아가기'});
    assert.equal(await back.count(),0);
    await page.locator('.report-nav a[href="#report-search"]').click();
    await page.locator('.report-section-nav a[href="#'+id+'"]').click();
    const summary=section.locator('.report-evidence-details > summary');
    for(const open of [true,false]){
      await page.waitForFunction(open=>document.querySelector('.report-evidence-details').open===open,open);
      const title=await summary.evaluate(el=>{
        const label=el.querySelector('span'),range=document.createRange();range.selectNodeContents(label);
        const a=el.getBoundingClientRect(),b=range.getBoundingClientRect();
        return {text:label.textContent,transform:getComputedStyle(label).transform,center:Math.abs(a.left+a.width/2-b.left-b.width/2)};
      });
      assert.equal(title.text,'원문 재확인 · 10개');assert.equal(title.transform,'none');assert.ok(title.center<2);
      await summary.press('Enter');
    }
    const source=section.getByRole('link',{name:/원문을 확인할 항목 보기/}).first();
    await source.scrollIntoViewIfNeeded();await source.focus();
    const top=await source.evaluate(el=>el.getBoundingClientRect().top);
    await source.press('Enter');
    await page.waitForFunction(()=>document.activeElement?.id==='report-issue-0');
    assert.equal(await back.evaluate(el=>getComputedStyle(el).position),'fixed');
    await back.click();
    await page.waitForFunction(()=>document.activeElement?.closest('.report-evidence-details'));
    assert.ok(Math.abs(await source.evaluate(el=>el.getBoundingClientRect().top)-top)<3);
    await back.click();await page.waitForURL('**/#report-search');
    await back.click();await page.waitForURL(url=>!url.hash);
    await back.waitFor({state:'hidden'});
  }finally{await page.close();}
}
(async()=>{
  const report=await richReport();
  report.integrity={version:1,checkedAt:new Date().toISOString(),note:'원문 대조',warnings:Array.from({length:10},()=>({field:'criticalIssues.0',message:'원문 확인 필요'}))};
  const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']});
  try{for(const width of [390,768,1440])await verify(browser,width,report);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
