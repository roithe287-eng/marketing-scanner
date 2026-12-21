'use client';
import React, {useState} from 'react';
import {caseInfo, type CaseId} from '@/lib/resultCases';
import {caseChecks, caseEdits} from './cases/checks';
import {SectorEditor, SectorReview, SectorPhone, TryNext} from './SectorDemo';
import ScannerIcon from '@/components/report/ScannerIcon';
import {profiles} from '@/lib/sampleProfiles';

export function CaseSector({id}: {id: CaseId}) {
  return <CaseWalkthrough key={id} id={id} />;
}

function CaseWalkthrough({id}: {id: CaseId}) {
  const item = caseInfo[id];
  const edits = caseEdits(id);
  const checks = caseChecks(id);
  const [step, select] = useState(0);
  const [mask, update] = useState(0);
  const totals = {check: 0, seen: 0, manual: 0};
  for (const row of checks) totals[row.state]++;
  const brief = edits
    .filter((_, i) => mask & (1 << i))
    .map(([label, before, after, , check]) =>
      [label + ' 수정 검토', '현재 · ' + before, '제안 · ' + after, check].join('\n'),
    )
    .join('\n\n');
  return (
    <div className="sd-live">
      <div className="sv-hero sd-hero">
        <div className="sd-layout">
          <SectorEditor
            edits={edits}
            editorId={id}
            heading={item.label + ' · ' + item.goal}
            badge="가상 사례"
            {...{step, mask, select, update}}
          />
          <SectorPhone
            {...{mask, step, select}}
            rows={edits.map((edit, slot) => ({edit, slot}))}
            brand={
              <>
                <ScannerIcon name={id === 'bedding' ? 'scan' : id} size={18} />
                {item.name}
              </>
            }
            cover={
              <span className="case-photo sd-picture" data-case={id} role="img" aria-label={item.product} />
            }
            heading={id === 'bedding' ? 'SS · Q 두 가지 크기' : profiles[id].hero}
            next={<TryNext site={id} />}
            action="다음 화면 체험"
            badges={['원문', '수정본', '체험용']}
          />
        </div>
      </div>
      <SectorReview
        source="원본"
        {...{checks, totals, edits, step, mask, update}}
        brief={brief ? '가상 사례 · ' + item.name + '\n\n' + brief : ''}
      />
    </div>
  );
}
export default CaseSector;
