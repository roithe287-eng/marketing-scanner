import { createHash, createPublicKey, verify } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { db, decode, getAccount, isOwnerAccount, key } from './saas/store'
import type { Account } from './saas/types'
import type { AdminRecord } from './verificationRecord'
import {extractWebsite} from './extractWebsite'
import {analyzeDiscoverability} from './analyzeDiscoverability'
import {withBudget} from './runtime/budget'
import { saveAdminRecord,getAdminRecords } from './saas/verificationHistory'
import { readJson } from './security/request'
import type { IndustryDecision, IndustryEvidence } from './industryDecisionSchema'
import type { ExtractedWebsiteData } from './extractWebsite'
import { publicUrl } from './security/safeFetch'

const verifier = createPublicKey({format:'der',type:'spki',key:Buffer.from('MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE++LfYFmaRuFj5UESylWjTzHhy6r/8mpgQyaY6HSWyFZB/prW4gnxQ8TfcV9gJsMnk8CgPlG6inmnKwrtuX5/tg==','base64')})
const date = (at:number) => new Date(at+32400000).toISOString().slice(0,10)
const reply = (data:unknown,status=200) => NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const denied = () => reply({state:'denied'},403)
export type VerifiedSalesJob={input:{url:string}; recipient:Account}
type Outcome={state:'done'|'limited'|'failed'|'working';record?:AdminRecord;saved?:boolean;status?:number}
const claim=`
 if redis.call('EXISTS',KEYS[1])==1 then return 0 end
 if tonumber(redis.call('GET',KEYS[2]) or '0')>=50 then return -1 end
 redis.call('INCR',KEYS[2])
 redis.call('EXPIRE',KEYS[2],172800)
 redis.call('SET',KEYS[1],ARGV[1],'EX',172800)
 return 1`

export async function signedDaily(req:NextRequest,analyze:(req:NextRequest,job:VerifiedSalesJob)=>Promise<Response>){
 try{
  const h=req.headers,sig=h.get('x-sales-daily')||''
  if(process.env.VERCEL_ENV!=='production'||req.nextUrl.hostname!=='www.mktscanner.com'||h.has('origin')||h.has('cookie')||h.has('x-scanner-verification')||!/^[-_a-zA-Z0-9]{86}$/.test(sig))return denied()
  const body=await readJson(req,1024)
  const {url,day,ts}=body||{}
  if(day!==date(Date.now())||!Number.isSafeInteger(ts)||Math.abs(Date.now()-ts)>90000||typeof url!=='string'||url.length>240||!/^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,63}\/?$/.test(url))return denied()
  const data=Buffer.from(JSON.stringify(['sales-scanner.v1',day,ts,url]))
  if(!verify('sha256',data,{key:verifier,dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')))return denied()
  publicUrl(url)
  const redis=db()
  const ownerId=await redis.get<string>(key('admin-initialized'))
  const recipient=ownerId&&await getAccount(ownerId)
  if(!recipient||!await isOwnerAccount(recipient))return denied()
  const host=new URL(url).hostname.replace(/^www\./,'')
  const base=key('sales:v1:'+day+':')
  const target=base+createHash('sha256').update(host).digest('hex')
  const fetchResult=async()=>decode<Outcome>(await redis.get(target))
  const prior=await fetchResult()
  const old=prior?.record
  const improve=old&&(
    (old.revision==='349dd6b2009153b4e0bc0246d46e60ca6a5a299c'&&(
     (old.industry==='판정 보류 · 정보 부족'&&/반찬|저당.{0,10}간식|안경원.{0,12}예약|타월|명상캠프/.test(old.basis))||
     (old.industry==='IT·서비스'&&/조직개발 컨설팅/.test(old.basis))||
     (old.industry==='정비·세차·차량 매장'&&/타이어/.test(old.basis)&&/타이어 렌탈/.test(old.stages[4].result))))||
    (old.revision==='88f4c74ff4dee0d5485ba44da7cd26e7da2c307c'&&old.industry==='판정 보류 · 정보 부족'&&/명상캠프/.test(old.basis)))
  if(prior&&old&&old.stages[0]?.state==='시간 초과'&&prior.saved&&!improve){
   const once=await redis.set(target+':readiness-extended','1',{nx:true,ex:172800})
   if(!once)return reply(prior)
   try{
    const data=await withBudget(15000,()=>extractWebsite(url),undefined,'홈페이지 확인 시간 초과')
    if(!data||data.collectionNotice||accessScreen(data)||new URL(data.finalUrl||url).hostname.replace(/^www\./,'')!==host)return reply(prior)
    const ds=await withBudget(72000,()=>analyzeDiscoverability(data,true,true),undefined,'검색 준비도 시간 초과')
    if(!ds)return reply(prior)
    const lowest=[ds.seoFoundation,ds.contentStructure,ds.redundancy,ds.geo,ds.structuredData,ds.eeat,ds.localBrand,ds.aiAnswerability].sort((a,b)=>a.score-b.score)[0]
    const note=String(ds.priorityActions?.[0]||lowest.guide||ds.summary||'').replace(/https?:\/\/\S+|[\w.%+-]+@[\w.-]+|0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}|[<>@\x00-\x1f]/gi,' ').trim().slice(0,340)
    const update:AdminRecord={...old,at:new Date().toISOString(),warnings:Math.max(0,old.warnings-1),stages:[...old.stages]}
    update.stages[0]={state:'성공',result:ds.overallScore+'점 · '+lowest.label+' '+lowest.score+'점',detail:'검색 준비도만 재측정 · '+note}
    if(!await saveAdminRecord(recipient,update))return reply(prior)
    const better:Outcome={state:'done',record:update,saved:true}
    await redis.set(target,JSON.stringify(better),{ex:172800})
    return reply(better)
   }catch{return reply(prior)}
  }
  if(prior&&!improve)return reply(prior)
  if(prior&&improve){
   const once=await redis.set(target+':check-evidence','1',{nx:true,ex:172800})
   if(!once)return reply(prior)
   const improved=await analyze(req,{input:{url},recipient})
   const result=improved.ok?await improved.json():null
   if(!result?._adminRecord||result._adminRecord.industry.includes('판정 보류'))return reply(prior)
   const better:Outcome={state:'done',record:result._adminRecord,saved:result._historySaved===true}
   await redis.set(target,JSON.stringify(better),{ex:172800})
   return reply(better)
  }
  const existing=(await getAdminRecords(recipient)).find(r=>date(Date.parse(r.at))===day&&new URL(r.url).pathname==='/'&&new URL(r.url).hostname.replace(/^www\./,'')===host)
  const pending:Outcome=existing?{state:'done',record:existing,saved:true}:{state:'working'}
  const claimed=Number(await redis.eval<unknown[],number>(claim,[target,base+'count'],[JSON.stringify(pending)]))
  if(claimed<0)return reply({state:'daily-limit'},429)
  if(!claimed)return reply(await fetchResult()||{state:'working'})
  if(existing)return reply(pending)
  const result=await analyze(req,{input:{url},recipient})
  const payload=result.ok?await result.json():null
  const record=payload?._adminRecord as AdminRecord|undefined
  const completed:Outcome=record?.scores?.length===8&&record.stages?.length===5?
    {state:'done',record,saved:payload._historySaved===true}:
    {state:result.ok||result.status===422?'limited':'failed',status:result.status}
  await redis.set(target,JSON.stringify(completed),{ex:172800})
  return reply(completed)
 }catch{return reply({state:'not-confirmed'},503)}
}

const blocked=/Access blocking country|Access Denied|Cloudflare Ray ID|Just a moment|접근이 제한|접속이 차단|보안 인증이 필요/i
export function accessScreen(data:ExtractedWebsiteData){
 return blocked.test(data.title+' '+data.bodyText.slice(0,240))
}
export function shopDecision(data:ExtractedWebsiteData,decision:IndustryDecision):IndustryDecision {
 if(data.collectionNotice||accessScreen(data))return decision
 if(decision.status==='matched'){
   const sourceUrl=decision.sourceUrl
   const evidence:IndustryEvidence[]=[{field:'title',url:sourceUrl,text:data.title.slice(0,180)},{field:'description',url:sourceUrl,text:(data.description||'').slice(0,180)}]
   if(decision.category==='it_service'&&/조직개발|퍼실리테이션/.test(data.title)&&/조직개발 컨설팅/.test(data.description)&&/전문 기업|리더십/.test(data.description))
     return {status:'matched',sourceUrl,evidence,category:'consulting',label:'조직개발 컨설팅·퍼실리테이션'}
   if(decision.category==='automotive'&&/타이어/.test(data.title+data.description)&&/렌[탈털]/.test(data.title+data.description)&&/렌[탈털]|약정|월 납입/.test(data.bodyText)){
     return {status:'matched',sourceUrl,evidence,category:'rental',label:'타이어 렌탈'}
   }
 }
 if(decision.status!=='review'||decision.reason!=='insufficient')return decision
 const sourceUrl=decision.sourceUrl
 const name=[data.title,...(data.h1||[])].join(' ')
 const about=data.description||data.ogDescription||''
 const body=[data.bodyText,...(data.ctaButtons||[])].join('\n')
 const line=(re:RegExp)=>body.split(/[\n\r]+/).find(t=>re.test(t)&&!/@|https?:|0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}/.test(t)&&t.trim().length<=165)?.trim()||''
 const sale=line(/장바구니|주문하기|바로구매|구매하기|[0-9,]{3,}원/)
 const evidence:IndustryEvidence[]=[]
 const add=(field:IndustryEvidence['field'],s:string)=>{if(s&&!evidence.some(e=>e.text===s))evidence.push({field,text:s.slice(0,180),url:sourceUrl})}
 add('title',data.title);add('description',about)
 let label=''
 if(/렌즈/.test(name)&&/안경원/.test(name)&&/예약|픽업/.test(name)&&/렌즈/.test(about)&&/안경원|픽업/.test(about)&&/예약/.test(about))
  label='렌즈 예약·안경원 픽업'
 else if(/반찬|한상|식단/.test(name)&&/반찬/.test(about+' '+body)&&(/정기배송|식단|새벽배송|밑반찬|국·요리/.test(about)||(sale&&/식단|메뉴|배송|오늘의 반찬|정기|메인요리/.test(body)))){
  label='가정식 반찬 주문·배송'
  add('body',line(/정기배송|식단|밑반찬|배송|오늘의 반찬|메인요리/))
 }else if(/저당.{0,10}간식/.test(name)&&/저당/.test(about)&&new Set(about.match(/뻥튀기|누룽지|웨하스|김과자|강냉이|비스킷|스낵/g)).size>=2&&sale)label='저당 간식 판매'
 if(!label&&/명상\s*캠프/.test(name)&&/자기계발|명상/.test(about)&&/신청하기|상담 받기/.test(body)&&/참가|참여|명상|캠프|프로그램|상담/.test(body)){
   label='자기계발 명상캠프'
   add('body',line(/신청하기|상담 받기/))
   return {status:'matched',category:'education',label,sourceUrl,evidence:evidence.slice(0,4)}
 }
 if(!label&&/타월|타올|수건/.test(about)&&/장바구니|구매하기|SHOP\b/.test(body)&&/타월|타올|수건|TOWEL/i.test(body)){
   label='타월·생활 섬유 판매'
   add('body',line(/타월|타올|수건|TOWEL/i))
 }
 if(!label)return decision
 add('body',sale)
 if(evidence.length<2)return decision
 return {status:'matched',category:label.includes('픽업')?'commerce':'ecommerce',label,sourceUrl,evidence:evidence.slice(0,4)}
}
