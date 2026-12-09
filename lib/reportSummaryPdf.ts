import {reportForPresentation} from './reportPresentation';
import {buildLocalPlaceReview} from './localPlaceReview';
import {HIRA_LICENSE} from './localSourceRows';
import {nonCommerceOpening} from './reportOpening';
import {safeHttpUrl} from './citationMeasurement';
import {evidencePriorities} from './evidenceReview';
import {REPORT_NOTICE_SUMMARY,REPORT_NOTICE_URL} from './reportNotice';
import {diagnosisScores,radarPoint} from './diagnosisVisuals';
import {buildKeywordRewrites,type KeywordRewrite} from './keywordRewrite';
import {wrapPdfText,type PdfTextStyle,type TextMeasurer} from './pdfLayout';
import type {MarketingReport} from './reportSchema';
import type {VisualPdfPage} from './reportVisualPdf';

/** A deliberately bounded, one-page brief. Full wording stays in the detailed PDF. */
export function buildReportSummaryPage(report:MarketingReport,measure:TextMeasurer):VisualPdfPage {
  report=reportForPresentation(report);
  const opening=nonCommerceOpening(report);
  const page:VisualPdfPage={lines:[],shapes:[]},ink='#202329',muted='#606875',red='#b9141a';
  function text(value:string,x:number,y:number,width:number,size=12,weight=400,color=ink,maxLines=2,href?:string) {
    const style:PdfTextStyle={size,weight,color,lineHeight:size*1.5};
    const lines=wrapPdfText(value,style,measure,width);
    lines.slice(0,maxLines).forEach((line,i)=>{
      let content=line.text;
      if(i===maxLines-1&&lines.length>maxLines){
        const parts=Array.from(new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(content),p=>p.segment);
        while(parts.length&&measure(parts.join('')+'…',style)>width)parts.pop();
        content=parts.join('')+'…';
      }
      page.lines.push({...style,text:content,x,y:y+i*style.lineHeight,width:measure(content,style),href});
    });
  }
  function rect(x:number,y:number,width:number,height:number,color='#f5f6f8',radius=10){page.shapes.push({kind:'rect',x,y,width,height,color,radius});}
  rect(48,48,4,35,red,2);
  text('MARKETING SCANNER · ONE-PAGE BRIEF',64,46,510,10,700,muted,1);
  text('마케팅 진단 · 한 장 요약',64,65,510,25,700,ink,1);
  const pageUrl=safeHttpUrl(report.url);
  text(report.meta?.siteName||report.meta?.domain||(pageUrl?new URL(pageUrl).hostname:'진단 페이지'),48,110,508,15,700,ink,1);
  text(report.url,48,138,508,10,400,muted,1,pageUrl??undefined);
  if(report.sitePurpose)text(`${report.sitePurpose.sector?.label||report.sitePurpose.label} · 다음 행동: ${report.sitePurpose.goal.label}`,48,156,508,10,600,muted,1);
  const local=buildLocalPlaceReview(report.siteDiagnostics);
  // Reserve a full source strip below the three recommendations on local reports.
  const cardStart=local?572:602, cardStep=local?111:124, cardHeight=local?105:116;
  const actionHeadingY=local?538:565;
  if(local){
    const booking=local.checks.find(check=>check.key==='booking');
    const place=local.place[0];
    const basicTitle=local.medical
      ?(local.hospitalMatched?'기본정보 저작자 · 건강보험심사평가원':'기관 대조 미확인 · 건강보험심사평가원')
      :local.storeCredit?'업체 기본정보 · 소상공인시장진흥공단':local.permitRecord?'업체 기본정보 · 행정안전부':'업체 기본정보 · 업체 홈페이지';
    const basicUrl=local.medical?local.credit.url:local.storeCredit?.url||(local.permitRecord?local.permitCredit.url:local.page.url);
    const sourceInk='#254d4b';
    rect(48,907,694,66,'#eff5f3',6);
    rect(291,917,1,46,'#c8d9d4',0);
    rect(519,917,1,46,'#c8d9d4',0);
    text(basicTitle,58,913,224,11,700,sourceInk,1,basicUrl);
    if(local.medical){
      text(local.credit.title,58,929,224,10.5,400,ink,1,local.credit.url);
      text(local.credit.date,58,944,224,10,400,ink,1,local.credit.url);
      text('공공누리 제1유형 · 출처표시',58,958,224,10,500,sourceInk,1,HIRA_LICENSE);
    }else if(local.storeCredit){
      text(local.storeCredit.source.replace('소상공인시장진흥공단 · ',''),58,932,224,10.5,400,ink,2,local.storeCredit.url);
    }
    if(booking){
      text('예약·문의 · '+booking.source,301,913,209,11,700,sourceInk,1,booking.url);
      text(booking.value,301,932,209,10.5,400,ink,2,booking.url);
    }
    text('플레이스 원문 · '+(place.value==='원문 열기'?'링크 확인':'링크 미확인'),529,913,203,11,700,sourceInk,1,place.value==='원문 열기'?place.url:undefined);
    if(local.permitRecord)text('인허가 · '+local.permitRecord.status+' · 행정안전부',529,932,203,10.5,400,ink,2,local.permitCredit.url);
  }
  if(opening){
    const blue='#174ca5',teal='#126477',questions=opening.questions.slice(0,3);
    rect(590,48,152,110,'#f3f6fc');text('콘텐츠 개선 방향',606,60,120,11,700,teal,1);
    text(questions.length?`대표 질문 ${questions.length}개`:'목적별 가이드',606,84,120,18,700,teal,2);
    text(questions.length?`전체 ${opening.questions.length}개 · 상세 PDF`:'페이지 주제 기반',606,133,120,10,400,muted,1);
    text('01  주요 주제와 다음 행동',48,178,342,15,700,ink,1);
    text('02  고객이 먼저 궁금해할 질문',422,178,320,15,700,ink,1);
    rect(48,211,342,304,'#f8fafc');rect(48,211,3,304,blue,0);text('대표 키워드·주제',68,232,302,12,700,teal,1);
    text(opening.topic,68,263,302,26,800,blue,3);
    text(`이어질 행동 · ${opening.goal}`,68,391,302,14,700,teal,2);
    text('키워드 → 고객 질문 → 홈페이지 답변',68,463,302,11,600,muted,2);
    if(questions.length)questions.forEach((q,i)=>{const y=211+i*104;rect(422,y,320,94);text(`질문 0${i+1}`,438,y+9,288,11,700,teal,1);text(q.question,438,y+31,288,13,700,ink,3);});
    else {rect(422,211,320,180);text('고객의 정보 탐색에서 시작하세요',438,230,288,14,700,ink,2);text('대상·제공 범위·이용 방법을 질문으로 정리하고, 실제 원문과 연결해 보세요.',438,282,288,13,400,muted,4);}
    text('03  질문에서 실행으로 · 콘텐츠 보강 방향',48,actionHeadingY,694,16,700,ink,1);
    const cards=questions.length?questions.map(q=>({title:q.question,detail:q.placement,copy:q.draft||q.template,label:q.draft?'원문 기반 답변':'확인 후 채울 작성 틀'})):report.sitePurpose!.checks.filter(c=>c.status!=='not_applicable').slice(0,3).map(c=>({title:c.label,detail:c.guide,copy:'현재 원문과 실제 운영 조건을 연결해 문답을 구성하세요.',label:'작성 방향'}));
    cards.slice(0,3).forEach((c,i)=>{const y=cardStart+i*cardStep;rect(48,y,694,cardHeight);text(c.title,64,y+9,662,13,700,ink,1);text(`위치·방향  ${c.detail}`,64,y+33,662,11,400,muted,2);text(`${c.label}  ${c.copy}`,64,y+70,662,11,600,blue,2);});
    text(REPORT_NOTICE_SUMMARY,48,982,694,9.5,400,muted,3);
    text('콘텐츠 기획 요약 · 관측값·측정 범위는 상세 PDF / '+REPORT_NOTICE_URL,48,1026,694,8,400,muted,1,REPORT_NOTICE_URL);
    return page;
  }
  const review=report.evidenceReview,held=review?.assessed===0;
  rect(590,48,152,110,held?'#f3f6fa':'#fff4f4');text(review?'HTML 기본 항목':'AI 참고 평가',606,60,120,11,700,muted,1);
  const scoreLabel=review?(held?'판정 보류':`${review.passed} / ${review.assessed}개`):`${report.overallScore} / 100`;
  text(scoreLabel,606,80,120,22,700,held?muted:red,1);
  text(review?(held?`확인 필요 ${review.unknown}개`:'충족 / 판정 항목'):'세부 배점 미검증',606,133,120,10,400,muted,1);
  text('01  8개 영역 진단',48,178,342,15,700,ink,1);
  text('02  먼저 검토할 3개 영역',422,178,320,15,700,ink,1);
  const scores=diagnosisScores(report.diagnosis),ordered=[...scores].sort((a,b)=>a.score-b.score);
  if(report.evidenceReview){
    const review=report.evidenceReview;
    review.axes.forEach((a,i)=>{const x=48+(i%2)*174,y=211+Math.floor(i/2)*76;rect(x,y,166,68);text(a.label,x+10,y+8,146,12,700);text(a.status==='unmeasured'?'미측정':'원문 관측·검토',x+10,y+33,146,11,400,muted,1);});
    const candidates=evidencePriorities(report);
    candidates.slice(0,3).forEach((a,i)=>{const y=211+i*104;rect(422,y,320,94);text(`0${i+1}  ${a.title}`,438,y+10,288,14,700);text(a.note,438,y+37,288,11,400,muted,2);});
    if(!local)text('관측된 보완 항목 → 추가 확인',422,529,320,10,400,muted,1);
  }else{
  for(const level of [100,80,60,40,20])page.shapes.push({kind:'polygon',x:48,y:210,width:342,height:310,points:scores.map((_,i)=>radarPoint(i,level,171,150,100)),color:'#dfe4eb',...(level===100?{fill:'#f8fafc'}:{})});
  page.shapes.push({kind:'polygon',x:48,y:210,width:342,height:310,points:scores.map((s,i)=>radarPoint(i,s.score,171,150,100)),color:red,fill:'#f8e1e4'});
  scores.forEach((s,i)=>{const p=radarPoint(i,100,219,360,137);rect(p.x-33,p.y-23,66,45,'#ffffff',6);text(s.short,p.x-measure(s.short,{size:10,weight:600,color:muted,lineHeight:15})/2,p.y-21,60,10,600,muted,1);text(`${s.score}점`,p.x-measure(`${s.score}점`,{size:13,weight:700,color:s.color,lineHeight:19.5})/2,p.y-4,60,13,700,s.color,1);});
  const average=String(Math.round(scores.reduce((n,s)=>n+s.score,0)/8));rect(185,335,68,52,'#ffffff',24);text(average,219-measure(average,{size:23,weight:700,color:ink,lineHeight:34.5})/2,335,60,23,700,ink,1);text('8영역 평균',219-measure('8영역 평균',{size:10,weight:400,color:muted,lineHeight:15})/2,368,68,10,400,muted,1);
  ordered.slice(0,3).forEach((s,i)=>{const y=211+i*104;rect(422,y,320,94);rect(422,y+14,3,22,s.color,1);text(`0${i+1}  ${s.label} · ${s.score}점`,438,y+10,288,14,700,ink,1);text(s.action,438,y+37,288,11,400,muted,2);});
  if(!local)text('점수가 낮은 순 · 동점은 차트 표시 순서',422,529,320,10,400,muted,1);
  }
  text('03  대표 TO-BE · 사실을 채워 사용할 작성 틀',48,actionHeadingY,694,16,700,ink,1);
  const rewrites=buildKeywordRewrites(report.keywordFrequency,report.meta),all=[...rewrites.singles,...rewrites.phrases];
  const chosen:KeywordRewrite[]=[];
  for(const kind of ['구체화','정리','배치','유지','문맥 검토']){const plan=all.find(p=>p.kind===kind);if(plan&&chosen.length<3)chosen.push(plan);}
  for(const plan of all){if(chosen.length===3)break;if(!chosen.includes(plan))chosen.push(plan);}
  chosen.forEach((p,i)=>{const y=cardStart+i*cardStep;rect(48,y,694,cardHeight);text(`${p.item.keyword} · ${p.kind}`,64,y+10,662,13,700,ink,1);text(`방향  ${p.action}`,64,y+34,662,11,400,muted,2);text(`작성 틀  ${p.template}`,64,y+71,662,11,600,red,2);});
  if(!chosen.length){rect(48,cardStart,694,cardHeight);text('저장된 반복 표현 제안이 없습니다.',64,cardStart+18,662,14,700);text('단어 빈도 데이터가 수집된 보고서에서 대표 TO-BE를 표시합니다.',64,cardStart+52,662,12,400,muted);}
  text(REPORT_NOTICE_SUMMARY,48,982,694,9.5,400,muted,3);
  text('대표 항목 요약 · 전체 근거는 상세 PDF / 진단 이용 안내: '+REPORT_NOTICE_URL,48,1026,694,8,400,muted,1,REPORT_NOTICE_URL);
  return page;
}
