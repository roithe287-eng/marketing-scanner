import React from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import type {SampleProfile} from '@/lib/sampleProfiles';
import type {SampleObservation} from '@/lib/sampleReport';

export type ComparedCheck = SampleObservation & {
  changed:boolean;
  priorFact:string;
  before:SampleObservation['state'];
};

type Preview = [current:string, topic:string, owner:string];

// Public descriptions of the sample evidence and the task's scope only.
// Passed checks get a verification topic, not an instruction to fix a defect.
function preview(row:SampleObservation, site:SampleProfile):Preview {
  const seen=row.state==='seen';
  switch(row.id){
    case 'description':
      return seen
        ?['검색용 설명이 본문과 별도로 등록돼 있습니다.','소개 문구와 본문 대조 기준','마케터']
        :[`본문에 ‘${site.detail}’ 정보가 있지만 검색용 소개 문구는 비어 있습니다.`,'검색 소개 문구 작성안','마케터'];
    case 'source':
      return seen
        ?['화면 너비에 따라 선택할 수 있는 이미지 파일이 두 개입니다.','기기별 이미지 로딩 검수','프론트엔드']
        :['이미지 한 장에 휴대폰과 PC용 파일을 구분하는 정보가 없습니다.','화면 크기별 이미지 설정 방법','프론트엔드'];
    case 'submit':
      return seen
        ?['폼 안의 보조 버튼에 일반 버튼 유형이 지정됐습니다.','버튼별 제출 동작 검수','프론트엔드']
        :[`‘${site.input}’ 입력란 옆의 보조 버튼이 폼을 바로 제출할 수 있습니다.`,'의도치 않은 제출 방지 방법','프론트엔드'];
    case 'share-desc':
      return seen
        ?['링크 공유 카드에 쓸 별도 설명이 등록돼 있습니다.','공유 문구 검수 기준','마케터']
        :[`‘${site.product}’ 링크를 공유할 때 사용할 별도 설명이 없습니다.`,'링크 공유용 소개 문구 작성안','마케터'];
    case 'share-image':
      return ['링크를 공유할 때 대표 이미지로 지정된 파일이 없습니다.','공유 이미지 연결 및 검수 방법','개발자'];
    case 'title':
      return seen
        ?[`검색 제목에 ‘${site.product}’ 정보와 업체명이 함께 있습니다.`,'검색 제목 검수 기준','마케터']
        :[`페이지 제목이 ‘홈’이라 ‘${site.product}’ 정보가 드러나지 않습니다.`,'검색 제목 수정안','마케터'];
    case 'images':
      return seen
        ?['페이지의 이미지에 대체 문구가 있습니다.','대체 문구 검수 기준','콘텐츠 담당자']
        :[`‘${site.detail}’ 앞의 이미지에 내용을 설명하는 대체 문구가 없습니다.`,'이미지 대체 문구 작성 방법','콘텐츠 담당자'];
    case 'industry':
      return [`‘${site.name}’의 본문에서 제공하는 상품이나 서비스를 확인했습니다.`,'주요 업무 소개 문구 점검','마케터'];
    case 'labels':
      return seen
        ?['버튼에서 점검 대상인 모호한 표현이 발견되지 않았습니다.','버튼 문구와 이동 경로 대조','기획자']
        :[`‘자세히 보기’만으로는 ‘${site.next}’ 단계로 이어지는지 알기 어렵습니다.`,'다음 행동을 알리는 버튼 문구','기획자'];
    case 'completion':
      return [`‘${site.goal}’ 완료 여부는 페이지 원문만으로 확인하기 어렵습니다.`,'완료 기록과 중복 집계 확인법','데이터 분석가'];
    case 'space':
      return seen
        ?['이미지에 가로와 세로 크기가 모두 지정됐습니다.','이미지 로딩 전후 화면 검수','프론트엔드']
        :['이미지의 크기 정보가 없어 불러오는 동안 아래 버튼이 밀릴 수 있습니다.','화면 밀림을 줄이는 설정 방법','프론트엔드'];
    case 'screen':
      return ['기기 너비에 맞춰 화면을 표시하는 설정이 있습니다.','모바일 화면 검수 기준','프론트엔드'];
    case 'sequence':
      return ['본문의 큰 제목 아래에 다음 단계의 소제목이 이어집니다.','제목 단계와 표시 방식 점검','콘텐츠 담당자'];
    case 'destination':
      return ['수집한 링크에 빈 주소가 없습니다. 실제 이동 여부는 별도 확인이 필요합니다.','링크와 버튼 동작 검수','프론트엔드'];
    case 'anchor':
      return seen
        ?[`링크의 도착 위치와 ‘${site.next}’ 영역이 일치합니다.`,'이동 후 화면 위치 검수','프론트엔드']
        :[`링크가 가리키는 위치와 ‘${site.next}’ 영역의 이름이 다릅니다.`,'페이지 안 이동 경로 수정안','프론트엔드'];
    case 'placeholder':
      return seen
        ?[`‘${site.input}’ 입력란에 고정된 이름표가 연결됐습니다.`,'입력 전후 이름표 검수','프론트엔드']
        :[`‘${site.input}’ 안내가 입력 예시로만 표시돼 값을 쓰면 사라집니다.`,'입력란 이름표 연결 방법','프론트엔드'];
  }
}

const labels={seen:'단서 확인',check:'보완 후보',manual:'직접 확인'};

export default function CheckPreview({row,site,initiallyOpen}:{
  row:ComparedCheck;site:SampleProfile;initiallyOpen:boolean;
}){
  const [current,topic,owner]=preview(row,site);
  return <details data-state={row.state} data-check={row.id} open={initiallyOpen}>
    <summary>
      <span className="mss-tag">{labels[row.state]}</span>
      <strong>{row.title}</strong>
      <span className="mss-fact">{row.fact}</span>
      <span className="mss-task-tag"><ScannerIcon name="lock" size={14}/>TO-BE</span>
      <ScannerIcon name="chevron" size={18}/>
    </summary>
    <div className="mss-action-pair">
      <div className="mss-current">
        <div className="mss-action-label"><b>AS-IS</b>{row.group}</div>
        <p>{current}</p>
        {row.changed&&<dl className="mss-delta">
          <div><dt>원본 · {labels[row.before]}</dt><dd>{row.priorFact}</dd></div>
          <div><dt>적용 후 · {labels[row.state]}</dt><dd>{row.fact}</dd></div>
        </dl>}
      </div>
      <div className="mss-join"><ScannerIcon name="arrow" size={18}/></div>
      <div className="mss-action">
        <div className="mss-action-label"><b>TO-BE</b>실행안<small>{owner}</small></div>
        <strong>{topic}</strong>
        <div className="mss-redacted">
          <div aria-hidden="true" className="mss-fog"><i/><i/><i/></div>
          <a href="/pricing#pricing-plans" aria-label={row.title+' · '+topic+' · 유료 플랜에서 확인 가능 · 이용요금 보기'}>
            <ScannerIcon name="lock" size={16}/>유료 플랜에서 확인 가능<ScannerIcon name="arrow" size={15}/>
          </a>
        </div>
      </div>
    </div>
  </details>;
}
