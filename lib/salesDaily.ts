import { createHash, createPublicKey, verify } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { db, decode, getAccount, isOwnerAccount, key } from './saas/store'
import type { Account } from './saas/types'
import type { AdminRecord } from './verificationRecord'
import { getAdminRecords } from './saas/verificationHistory'
import { readJson } from './security/request'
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
  if(prior)return reply(prior)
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
    {state:result.ok?'limited':'failed',status:result.status}
  await redis.set(target,JSON.stringify(completed),{ex:172800})
  return reply(completed)
 }catch{return reply({state:'not-confirmed'},503)}
}
