import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {MarketingReportSchema} from '../lib/reportSchema';
import {buildReportDocument} from '../lib/reportDocument';
import {buildReadingSections,buildReadingPdfPages,buildReadingContents,type ReadingSection} from '../lib/reportReadingPdf';
import {PDF_PAGE,type PdfTextStyle} from '../lib/pdfLayout';
import {fixture} from './fixtures/report';
import {nonCommerceGoalReport} from './fixtures/noncommerce-goal-report';
const measure=(s:string,t:PdfTextStyle)=>Array.from(s).reduce((n,c)=>n+(/[ -~]/.test(c)?.5:1)*t.size*(t.weight>=600?1.04:1),0);
const normalize=(s:string)=>s.replace(/\s/g,'');
const value=(s:string)=>s.match(/^[^\n:：]{1,32}[:：]([\s\S]*)$/)?.[1].trim()||s.trim();
const report=MarketingReportSchema.parse(JSON.parse(readFileSync(new URL('./fixtures/usability-report.json',import.meta.url),'utf8')));

test('detailed PDF keeps every distinct result, source, and instruction; only exact repetitions become links',()=>{
  const original=JSON.stringify(report),source=buildReportDocument(report),sections=buildReadingSections(report),blocks=sections.flatMap(s=>s.blocks);
  const pages=buildReadingPdfPages(sections,measure),lines=pages.flatMap(p=>p.lines),all=normalize(lines.map(l=>l.text).join(''));
  const displayed=new Map<number,string>();for(const line of lines)if(line.sourceId!==undefined)displayed.set(line.sourceId,(displayed.get(line.sourceId)||'')+line.text);
  for(const b of blocks){
    if(b.sourceId===undefined||b.kind==='heading')continue;
    assert.equal(normalize(displayed.get(b.sourceId)||''),normalize(b.text),`all literal glyphs: ${b.text.slice(0,90)}`);
    if(b.originalText){const target=blocks.find(t=>t.anchor===b.targetId);assert.ok(target);assert.equal(value(target.text),value(b.originalText),'references require exact equality, never semantic summarization');}
  }
  for(const [i,b] of source.entries()){
    const direct=blocks.find(v=>v.sourceId===i);
    if(direct)continue;
    assert.ok(blocks.some(v=>v.text===b.text&&v.href===b.href),'shared instructions retain complete wording: '+b.text.slice(0,70));
  }
  for(const b of source.filter(b=>b.href))assert.ok(lines.some(l=>l.href===b.href),'source URL retained');
  assert.ok(all.includes(normalize('마지막 페이지 확인 문구')));
  assert.ok(blocks.some(b=>b.references?.length));assert.ok(blocks.some(b=>b.originalText));
  assert.equal(JSON.stringify(report),original,'the saved report is never changed by presentation');
});

test('contents and common-guide links resolve to real pages with matching printed page numbers',()=>{
  const sections=buildReadingSections(report),pages=buildReadingPdfPages(sections,measure),contents=buildReadingContents(sections,pages,measure,10);
  const ids=new Map<string,number>();pages.forEach((p,i)=>p.anchors?.forEach(id=>ids.set(id,i)));
  for(const line of [...contents,...pages].flatMap(p=>p.lines))if(line.targetId&&line.targetId!=='visual-report-start')assert.ok(ids.has(line.targetId),line.targetId);
  for(const section of sections){
    const number=String(10+contents.length+ids.get(section.id)!+1);
    assert.ok(contents.some(p=>p.lines.some(l=>l.targetId===section.id&&l.text===number)),section.title);
  }
  assert.ok(contents.some(p=>p.lines.some(l=>l.targetId==='visual-report-start')));
});

test('visual detail rows, comparison cards and contents respect page and column boundaries',()=>{
  const sections=buildReadingSections(report),pages=buildReadingPdfPages(sections,measure),contents=buildReadingContents(sections,pages,measure,10);
  for(const [i,p] of [...contents,...pages].entries()){
    for(const l of p.lines){assert.ok(l.x>=48&&l.x+l.width<=744.01,`horizontal page ${i}: ${l.text}`);assert.ok(l.y>=46&&l.y+l.lineHeight<=PDF_PAGE.contentBottom+.01,`vertical page ${i}: ${l.text}`);}
    for(const s of p.shapes)if(s.kind==='rect'){assert.ok(s.x>=48&&s.x+s.width<=744.01);assert.ok(s.y>=48&&s.y+s.height<=PDF_PAGE.contentBottom+.01);}
  }
  const pair=pages.find(p=>p.lines.some(l=>l.text==='현재:')&&p.lines.some(l=>l.text==='제안·작성 틀:'));
  assert.ok(pair);const before=pair.lines.find(l=>l.text==='현재:')!,after=pair.lines.find(l=>l.text==='제안·작성 틀:')!;
  assert.equal(before.y,after.y);assert.ok(after.x>before.x+300);
  assert.ok(pages.some(p=>p.shapes.filter(s=>s.kind==='rect'&&s.color==='#2442b5'&&s.height===4).length===8),'all eight scores have proportional bars');
  const score=sections.find(s=>s.title==='영역별 점수')!;
  const nearBottom=buildReadingPdfPages([{id:'preceding',title:'앞선 내용',group:score.group,blocks:[{kind:'body',text:Array(28).fill('앞선 진단 내용').join('\n')}]},score],measure);
  const scorePage=nearBottom.find(p=>p.anchors?.includes(score.id))!;
  assert.equal(scorePage.shapes.filter(s=>s.kind==='rect'&&s.color==='#2442b5'&&s.height===4).length,8,'score directory anchor, heading and complete card grid stay together');
});

test('very long Unicode paragraphs continue without losing text or orphaning the next subsection heading',()=>{
  const long='긴원문 👨‍👩‍👧‍👦 e\u0301  확인 '.repeat(800);
  const section:ReadingSection={id:'stress',title:'긴 원문 검증',group:'01  진단 결과·확인 근거',blocks:[
    {kind:'subheading',text:'긴 문단',sourceId:0},{kind:'body',text:'근거: '+long,sourceId:1},
    {kind:'subheading',text:'다음 실행',sourceId:2},{kind:'body',text:'실행: '+'마지막 문장 확인 '.repeat(30),sourceId:3},
  ]};
  const pages=buildReadingPdfPages([section],measure),printed=pages.flatMap(p=>p.lines).filter(l=>l.sourceId===1).map(l=>l.text).join('');
  assert.equal(normalize(printed),normalize(section.blocks[1].text));assert.ok(pages.length>3);
  const last=pages.find(p=>p.lines.some(l=>l.sourceId===2))!;assert.ok(last.lines.some(l=>l.sourceId===3));
  for(const p of pages)for(const l of p.lines)assert.ok(l.y+l.lineHeight<=PDF_PAGE.contentBottom+.01);
});

test('basic reports keep the same data and useful navigation without invented observations',()=>{
  const sections=buildReadingSections(fixture),pages=buildReadingPdfPages(sections,measure);
  assert.ok(pages.length);assert.ok(sections.some(s=>s.title==='분석 대상과 결과'));
  assert.ok(pages.flatMap(p=>p.lines).some(l=>l.text.includes('측정 불가')||l.text.includes('미확인')));
});

test('developer handoffs close each of the four PDF groups with actual, linked requests',()=>{
  const sections=buildReadingSections(report),pages=buildReadingPdfPages(sections,measure);
  const groups=[...new Set(sections.map(section=>section.group))];
  assert.equal(groups.length,4);
  for(const group of groups){
    const members=sections.filter(section=>section.group===group),handoff=members.at(-1)!;
    assert.equal(members.filter(section=>section.id.startsWith('developer-handoff-')).length,1);
    assert.match(handoff.title,/^개발자 전달 사항/);
    const tasks=handoff.blocks.filter(block=>block.kind==='subheading');
    assert.equal(handoff.blocks.find(block=>block.indexHeading)?.text,`수정 목차 · ${tasks.length}개 작업`);
    for(const task of tasks){
      const start=handoff.blocks.indexOf(task),fields=handoff.blocks.slice(start+1,start+7);
      assert.deepEqual(fields.map(block=>block.text.split(':')[0]),['확인 근거','수정 위치','실행 순서','기대효과','검증 지표','완료 기준']);
      assert.match(fields[2].text,/1\. [\s\S]+\n2\. /u);
      assert.ok(handoff.blocks.some(block=>block.targetId===task.anchor&&block.text===task.text));
      const taskPage=pages.find(page=>page.anchors?.includes(task.anchor!))!;
      const top=taskPage.anchorOffsets?.[task.anchor!];
      assert.ok(top!==undefined&&top>=82,task.text);
      assert.ok(taskPage.lines.some(line=>line.y>=top&&line.text==='확인 근거:'),task.text);
    }
    assert.ok(handoff.blocks.some(block=>block.targetId&&sections.some(section=>section.id===block.targetId)));
    const openingPage=pages.find(page=>page.anchors?.includes(handoff.id))!;
    assert.ok(openingPage.lines.some(line=>line.text.startsWith('수정 목차')),'the section lands beside its work index');
    assert.ok(openingPage.lines.some(line=>line.targetId===tasks[0].anchor),'the first local link fits the index opening');
  }
});

test('developer verification uses the site purpose and marks unconfirmed operation',()=>{
  for(const [sample,goal] of [['medical-goal','진료 예약 확정'],['fortune-booking','상담 예약 확정'],['fortune-reading','풀이 결과 열람']] as const){
    const sections=buildReadingSections(nonCommerceGoalReport(sample));
    const diagnosis=sections.find(section=>section.id==='developer-handoff-01')!.blocks.map(block=>block.text).join(' ');
    const verification=sections.find(section=>section.id==='developer-handoff-04')!.blocks.map(block=>block.text).join(' ');
    assert.ok(diagnosis.includes(goal));assert.ok(verification.includes(goal));
    assert.match(verification,/실제 완료 건수와 이벤트 수신 상태는 이 PDF에서 확인할 수 없습니다/);
    assert.doesNotMatch(verification,/구매 완료|결제 이벤트/);
    const edits=sections.find(section=>section.id==='developer-handoff-03')!.blocks.map(block=>block.text).join(' ');
    assert.match(edits,/<head>/u);
    assert.match(edits,/meta\[name="description"\]/u);
    assert.match(edits,/수집 HTML 선택자/u);
  }
});

test('contents and evidence links land at the individual headings on a shared detail page',()=>{
  const pages=buildReadingPdfPages(['먼저 볼 근거','두 번째 근거'].map((title,i)=>({
    id:'section-'+i,title,group:'진단 요약',blocks:[{kind:'body',text:'근거 문장 '+i,anchor:'source-'+i}],
  })),measure);
  assert.equal(pages.length,1);
  const page=pages[0];
  for(const [id,text] of [['section-0','먼저 볼 근거'],['source-0','근거 문장 0'],['section-1','두 번째 근거'],['source-1','근거 문장 1']]){
    assert.equal(page.anchorOffsets?.[id],page.lines.find(line=>line.text===text)!.y);
  }
});

test('PDF comparison boxes fit their own lines and very uneven passages reflow at full width',()=>{
  const pair=(after:string)=>buildReadingPdfPages([{id:'comparison',title:'문구 대조',group:'수정안',blocks:[
    {kind:'body',text:'현재: 짧은 문구',sourceId:0},
    {kind:'body',text:'개선 후: '+after,sourceId:1},
  ]}],measure)[0];
  const short=pair('첫째 줄\n둘째 줄\n셋째 줄');
  const boxes=short.shapes.filter(s=>s.kind==='rect'&&s.radius===8);
  assert.equal(boxes.length,2);
  assert.ok(boxes[0].kind==='rect'&&boxes[1].kind==='rect'&&boxes[1].height-boxes[0].height===44);
  const after=Array(9).fill('실제 서비스 조건을 확인한 운영 담당자의 상세 문구').join('\n');
  const long=pair(after),first=long.lines.find(l=>l.sourceId===0)!,second=long.lines.find(l=>l.sourceId===1)!;
  assert.ok(second.y>first.y);assert.ok(Math.abs(second.x-first.x)<=4);
  assert.ok(long.shapes.filter(s=>s.kind==='rect'&&s.width===PDF_PAGE.contentWidth).length>=2);
  const printed=long.lines.filter(l=>l.sourceId===1).map(l=>l.text).join('');
  assert.equal(normalize(printed),normalize('개선 후: '+after));
});

test('directory labels respect the actual number of visual pages and columns',()=>{
  const sections:ReadingSection[]=[{id:'one',title:'첫 내용',group:'확인 항목',blocks:[]}];
  const detail=buildReadingPdfPages(sections,measure);
  const contents=(prefix:number)=>buildReadingContents(sections,detail,measure,prefix).flatMap(p=>p.lines);
  assert.ok(contents(1).some(line=>line.text==='목차 1 / 1'));
  assert.ok(!contents(1).some(line=>line.targetId==='visual-report-start'));
  assert.equal(contents(2).find(line=>line.targetId==='visual-report-start')?.text.trim(),'차트와 인포그래픽  3쪽');
  const longer=Array.from({length:90},(_,i)=>({...sections[0],id:'item-'+i,title:'점검 항목 '+i}));
  const many=buildReadingContents(longer,buildReadingPdfPages(longer,measure),measure,2);
  assert.ok(many.length>1);
  assert.ok(many.at(-1)!.lines.some(line=>line.text===`목차 ${many.length} / ${many.length}`));
  assert.ok(many.some(p=>p.lines.some(l=>l.text==='확인 항목 · 계속')));
});

test('continued detail headings return to their own section and orphaned entries have no false folio',()=>{
  const section:ReadingSection={id:'source-detail',title:'검토할 원문',group:'근거',blocks:[
    {kind:'body',text:'근거: '+Array.from({length:180},(_,i)=>'수집한 근거 '+(i+1)).join('\n')},
  ]};
  const pages=buildReadingPdfPages([section],measure);
  assert.ok(pages.length>1);
  assert.ok(pages.slice(1).every(page=>page.lines.some(line=>line.text===section.title&&line.targetId===section.id)));
  const [contents]=buildReadingContents([section],[],measure,1);
  assert.ok(contents.lines.some(line=>line.text==='—'&&!line.targetId));
  assert.ok(!contents.lines.some(line=>line.targetId===section.id));
});
