'use client';
import React, { useState } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
export function SamplePhoto({ clinic = false }: { clinic?: boolean }) {
  const [missing, fail] = useState(false);
  return (
    <div className="ml-photo" data-clinic={clinic}>
      {missing ? (
        <ScannerIcon name={clinic ? 'clinic' : 'beauty'} size={32} />
      ) : (
        <img
          alt={clinic ? '가상 치과 접수 공간' : '온결 수분 크림 예시'}
          width={1536}
          height={1024}
          src="/images/sample-sectors.webp"
          onError={() => fail(true)}
        />
      )}
    </div>
  );
}
export function CreativePair({ recall = false }: { recall?: boolean }) {
  const scenes = recall
    ? [
        ['수정 전', '매일 만나는 촉촉함', '온결 수분 크림 · 첫 구매 할인', '자세히 보기'],
        ['수정 후', '온결 수분 크림', '첫 구매 할인 · 최대 30%', '할인받고 구매하기'],
      ]
    : [
        ['광고 소재', '첫 구매 30% 할인', '무료배송 · 당일 발송', '회원 전용 적립금'],
        ['상품 상세', '최대 30% 할인 쿠폰', '5만 원 이상 결제 시 무료배송', '회원 전용 적립금 받기'],
      ];
  return (
    <div className="ml-scenes" data-mode={recall ? 'recall' : 'match'}>
      {scenes.map(([name, title, line, cta], i) => (
        <figure key={i}>
          <SamplePhoto />
          <figcaption>
            <span>{name}</span>
            <b>{title}</b>
            <p>{line}</p>
            <strong>{cta}</strong>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
