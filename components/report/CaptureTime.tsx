import React from 'react';
import {retentionTime} from '@/lib/reportRetention';

export default function CaptureTime({value}:{value?:string}){
  const timestamp=value?Date.parse(value):NaN;
  return Number.isFinite(timestamp)?<time dateTime={value}>{retentionTime(timestamp)}</time>:<>기록 없음</>;
}
