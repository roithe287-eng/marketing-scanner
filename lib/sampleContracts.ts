import type {SampleId} from './sampleProfiles';

// Proposed responses illustrate a contract, not actual endpoints or scanner results.
type Example={input:string;accepted:Record<string,unknown>;alternative:Record<string,unknown>};
export const contracts:Record<SampleId,[Example,Example,Example]>={
  food:[
    {input:'상품 상세 조회 · 한 팩 기준',accepted:{servings:2,grams:780},alternative:{servings:1}},
    {input:'옵션별 상품가 조회 · 원 단위',accepted:{packs:1,servings:2,subtotal:18900},alternative:{packs:2,servings:4,subtotal:37800}},
    {input:'전골 2팩 · 가능 재고와 배송비 재확인',accepted:{packs:2,subtotal:37800,shipping:3000,total:40800},alternative:{availablePacks:1,canOrder:false}},
  ],
  beauty:[
    {input:'라벨 승인 여부에 따른 제품 정보',accepted:{skinType:'건성',use:'세안 후'},alternative:{skinType:null,use:null}},
    {input:'용량별 1개 가격과 구매 가능 여부',accepted:{ml:20,price:12000,available:true},alternative:{ml:50,price:24000,available:false}},
    {input:'50mL 제품 정보 조회',accepted:{guideVisible:true,available:true},alternative:{guideVisible:true,available:false}},
  ],
  clinic:[
    {input:'평일과 휴진일 일정 조회',accepted:{hours:'09:00–18:00',closed:false},alternative:{weekday:'토',closed:true}},
    {input:'평일 접수 조건 조회 · 병원 현지 시각',accepted:{lastEntry:'17:30',close:'18:00'},alternative:{now:'17:40',canRegisterToday:false}},
    {input:'7일 오후 2시 선택 · 예약 확정 전',accepted:{slot:'07 14:00',available:true,confirmed:false},alternative:{slot:'07 14:00',available:false,confirmed:false}},
  ],
  property:[
    {input:'전용 84㎡ 도면 조회',accepted:{area:84,planReady:true},alternative:{area:84,planReady:false}},
    {input:'방문 목적지와 대체 약도 제공',accepted:{destination:'모델하우스',parking:'안내관 옆'},alternative:{openMap:false,showDirections:true}},
    {input:'12일 오전 11시 희망일 접수',accepted:{state:'pending',confirmed:false},alternative:{state:'full',confirmed:false}},
  ],
  education:[
    {input:'과정별 안내 조회',accepted:{level:'입문',minutes:120},alternative:{level:'중급',minutes:null}},
    {input:'수강 준비 상태와 문의 가능 여부',accepted:{laptop:true,accountReady:true},alternative:{accountReady:false,canInquire:true}},
    {input:'주말반 일정 확인 · 문의 작성 전',accepted:{time:'주말 10:00',canInquire:true},alternative:{classFull:true,otherTime:'평일 19:00'}},
  ],
  b2b:[
    {input:'도면 준비 상태에 따른 다음 단계',accepted:{drawingReady:true,next:'견적 검토'},alternative:{drawingReady:false,next:'도면 요건 안내'}},
    {input:'도면 첨부 검증 · 상한 20MB 포함',accepted:{format:'STEP',mb:20,valid:true},alternative:{mb:21,valid:false,error:'용량 초과'}},
    {input:'수량 2개 · 도면 교체 후 제출 전 확인',accepted:{format:'STL',mb:5,quantity:2,submitted:false},alternative:{mb:21,quantity:2,submitted:false,error:'용량 초과'}},
  ],
};
