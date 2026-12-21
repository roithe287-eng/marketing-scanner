"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import {requestJson, RequestError} from '@/lib/client/request';
import {z} from 'zod';
import { ACCOUNT_PLANS, type Account } from "@/lib/saas/types";
export type AccessState = {
  kind: "loading" | "guest" | "internal" | "account" | "error";
  admin?: boolean;
  account?: Omit<Account, "passwordHash">;
  usage?: Record<string, number>;
  reports?: { id: string; url: string; title: string; createdAt?: number; expiresAt?: number; isPrivate?:boolean }[];
  message?: string;
};
const AccountSchema=z.object({
  id:z.string(),email:z.string(),name:z.string(),company:z.string(),
  role:z.enum(['admin','customer']),status:z.enum(['approved','suspended']),
  expiresAt:z.number(),monthlyLimit:z.number(),version:z.number(),createdAt:z.number(),
  plan:z.enum(ACCOUNT_PLANS).optional(),paid:z.boolean().optional(),internalReview:z.boolean().optional(),
  features:z.object({competitor:z.boolean(),deepdive:z.boolean(),reports:z.boolean()}),
});
const AccessSchema=z.object({
  kind:z.enum(['guest','internal','account']),admin:z.boolean().optional(),account:AccountSchema.optional(),
  usage:z.record(z.number()).optional(),reports:z.array(z.object({id:z.string(),url:z.string(),title:z.string(),createdAt:z.number().optional(),expiresAt:z.number().optional(),isPrivate:z.boolean().optional()})).optional(),
}).refine(value=>value.kind!=='account'||!!value.account);
// Only repeat an idempotent access read. Never replay a scan, a rejected grant or an invalid payload.
export async function readAccess(withReports: boolean, signal: AbortSignal) {
  const load = () => requestJson('/api/access'+(withReports?'?reports=1':''),{cache:'no-store',signal},15000);
  const data = await load().catch(error => {
    if (signal.aborted || !(error instanceof RequestError) || ![0,502,503,504].includes(error.status)) throw error;
    return load();
  });
  return AccessSchema.parse(data);
}

// Back/forward caching and mobile app switching can restore the archive without a
// focus event. Refresh the read only, retaining search, filters and scroll position.
export function watchAccountReturn(refresh: () => void) {
  let frame: number | undefined;
  const visible = () => {
    if (document.visibilityState !== 'visible' || frame !== undefined) return;
    frame = window.requestAnimationFrame(() => {
      frame = undefined;
      if (document.visibilityState === 'visible') refresh();
    });
  };
  const restored = (event: PageTransitionEvent) => { if (event.persisted) visible(); };
  window.addEventListener('focus', visible);
  window.addEventListener('pageshow', restored);
  document.addEventListener('visibilitychange', visible);
  return () => {
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    window.removeEventListener('focus', visible);
    window.removeEventListener('pageshow', restored);
    document.removeEventListener('visibilitychange', visible);
  };
}

export function useAccess(withReports = false) {
  const [access,setAccess]=useState<AccessState>({kind:'loading'});
  const active=useRef<AbortController|null>(null);
  const refresh=useCallback(async()=>{
    active.current?.abort();
    const controller=new AbortController();active.current=controller;
    try{
      const data=await readAccess(withReports, controller.signal);
      if(!controller.signal.aborted)setAccess(data);
    }catch{
      if(!controller.signal.aborted)setAccess({kind:'error',message:'접근 권한을 확인하지 못했습니다. 새로고침해 주세요.'});
    }
  },[withReports]);
  useEffect(()=>{
    void refresh();
    const update=()=>void refresh();
    const stopWatching = withReports ? watchAccountReturn(update) : undefined;
    if (!withReports) window.addEventListener('focus',update);
    window.addEventListener('scanner-usage',update);
    return()=>{
      active.current?.abort();
      stopWatching?.();
      if (!withReports) window.removeEventListener('focus',update);
      window.removeEventListener('scanner-usage',update);
    };
  },[refresh,withReports]);
  return {access,refresh};
}
