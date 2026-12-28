import chromium from '@sparticuz/chromium';
import puppeteer, {type Browser} from 'puppeteer-core';
import {budgetSignal} from './runtime/budget';
import {AccessError} from './security/request';

let pending:Promise<string>|undefined;
export async function withCapturePage<T>(work:(page:import('puppeteer-core').Page)=>Promise<T>){
  const signal=budgetSignal();
  chromium.setGraphicsMode=false;
  const executablePath=await (pending??=chromium.executablePath().catch(error=>{pending=undefined;throw error;}));
  signal?.throwIfAborted();
  let browser:Browser|undefined;
  const stop=()=>{try{browser?.process()?.kill('SIGKILL');}catch{}};
  try{
    const args=chromium.args.filter(a=>!/^--(?:allow-running-insecure-content|disable-web-security|disable-site-isolation-trials|disable-features|headless|enable-features)/.test(a));
    browser=await puppeteer.launch({args:[...args,'--host-resolver-rules=MAP * ~NOTFOUND','--disable-background-networking','--disable-extensions','--disable-webgl','--disable-gpu','--disable-sync'],
      executablePath,headless:'shell',pipe:true,timeout:8500,protocolTimeout:13000,
      defaultViewport:{width:1280,height:800,deviceScaleFactor:1},
      env:{PATH:process.env.PATH,LD_LIBRARY_PATH:process.env.LD_LIBRARY_PATH,FONTCONFIG_PATH:process.env.FONTCONFIG_PATH,HOME:'/tmp',LANG:'ko_KR.UTF-8'}});
    signal?.addEventListener('abort',stop,{once:true});
    signal?.throwIfAborted();
    const page=await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setBypassServiceWorker(true);
    return await work(page);
  }catch(e){
    if(e instanceof AccessError)throw e;
    console.warn('capture-render',e instanceof Error?e.name:'unknown');
    throw new AccessError(503,'화면을 불러오지 못했습니다. 잠시 후 다시 시도하세요.');
  }finally{
    signal?.removeEventListener('abort',stop);
    if(browser){const killer=setTimeout(stop,1700);try{await browser.close()}catch{stop()}finally{clearTimeout(killer)}}
  }
}
