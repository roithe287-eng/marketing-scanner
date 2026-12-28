import type {ProductOfferAudit} from './searchEvidenceSchema';

// One metric amount per single unit. Never collapse a pack, a range or a bonus
// into a price per unit. Dimensions with different units are not comparable.
export function singleAmount(text:string){
  const normalized=text.normalize('NFKC').toLowerCase();
  if(/[×+~]|(?:\d|\b)[ ]*[x*][ ]*\d|(?:ml|kg|mg|l|g)\s*[x*]\s*\d|\d+\s*(?:개입|개|팩|세트|병|봉|박스)|증정|기획|묶음|옵션|세트/.test(normalized))return;
  const tokens=Array.from(normalized.matchAll(/(?:^|[^\d.,-])(\d{1,5}(?:\.\d{1,3})?)\s*(kg|mg|ml|l|g)(?![a-z\d])/g));
  if(tokens.length!==1)return;
  const [,number,unit]=tokens[0];
  const scale=unit==='kg'?1000000:unit==='l'||unit==='g'?1000:1;
  const value=Number(number)*scale;
  return value>0?{amount:Math.round(value*1000)/1000,dimension:unit.endsWith('l')?'volume':'mass',label:number+' '+unit}:undefined;
}

export function compareLabel(audit:ProductOfferAudit,printed:string){
  const fromPage=singleAmount(audit.visibleProduct||''),fromSchema=singleAmount(audit.product);
  const image=singleAmount(printed);
  const prices=Array.from(printed.normalize('NFKC').matchAll(/(?:^|[^\d.,-])(\d{1,3}(?:,\d{3})+|\d{1,8})\s*원/g));
  const price=audit.fields.find(f=>f.id==='price');
  const currency=audit.fields.find(f=>f.id==='currency');
  const comparable=!!audit.visibleProduct&&!!price&&['match','mismatch'].includes(price.state)&&
    currency?.state==='match'&&currency.markup==='KRW'&&prices.length===1&&!!fromPage&&!!fromSchema&&!!image&&
    image.dimension===fromPage.dimension&&image.dimension===fromSchema.dimension&&
    !/소비자가|정상가|취소선|기존가|할인|쿠폰|회원|정가|정기|특가|적립|부터|최대|배송|%/.test(printed);
  if(!comparable)return;
  const won=Number(prices[0][1].replace(/,/g,''));
  return [
    {name:'용량·중량',image:image.label,page:fromPage.label,markup:fromSchema.label,
      match:image.amount===fromPage.amount&&image.amount===fromSchema.amount},
    {name:'판매가(원)',image:String(won),page:price.page,markup:price.markup,
      match:won===Number(price.page)&&won===Number(price.markup)},
  ];
}

// Separate printed amounts from calculations. A single price or a promotion
// without both labels cannot establish a discount or an ordinary selling price.
export function compactOrderRows(lines:string[]){
  const prices=lines.filter(s=>/^판매가\s*[:：]?\s*[\d,]+\s*원$/.test(s));
  if(prices.length!==1)return lines;
  const idx=lines.indexOf(prices[0]);
  const sale=prices[0].replace(/\D/g,'');
  const titles=lines.slice(0,idx).filter(s=>s.length>5&&/\d\s*(?:ml|l|kg|mg|g|매입|개입)/i.test(s)&&!/\d\s*원|%/.test(s));
  if(titles.length!==1)return lines;
  const title=titles[0];
  const matches=(s:string)=>/^[\d,]+원?$/.test(s)&&s.replace(/\D/g,'')===sale;
  const result=lines.slice(0,idx+1);
  for(let i=idx+1;i<lines.length;i++){
    const line=lines[i];
    if(/^TOTAL\s*:?\s*0원?\s*\(0개\)$/i.test(line))continue;
    if(line===title&&matches(lines[i+1]||'')){i++;continue;}
    if(line.startsWith(title+' ')&&matches(line.slice(title.length).trim()))continue;
    result.push(line);
  }
  return result;
}

function checkoutText(text:string){
  const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const sale=lines.find(x=>/^판매가\s*[:：]?\s*[\d,]+\s*원$/.test(x));
  if(!sale||lines.length<4)return text;
  const price=sale.replace(/\D/g,'');
  const index=lines.indexOf(sale);
  const titles=lines.slice(0,index).filter(x=>x.length>3&&singleAmount(x)&&!/[원%]/.test(x));
  if(titles.length!==1)return text;
  const title=titles[0];
  const rest=lines.filter((line,i)=>{
    if(i<=index)return true;
    if(/^배송\s*방법\s*[:：]?\s*택배$/.test(line))return false;
    if(/^배송비\s*[:：]?\s*(?:무료|[\d,]+\s*원(?:\s*\(\s*[\d,]+\s*원\s*이상\s*구매\s*시\s*무료\s*\))?)$/.test(line))return false;
    if(/^TOTAL\s*:?\s*0원?\s*\(0개\)$/i.test(line))return false;
    if(line.startsWith(title+' ')){
      const p=line.slice(title.length).trim();
      if(/^[\d,]+원?$/.test(p)&&p.replace(/\D/g,'')===price)return false;
    }
    return true;
  });
  if(rest.slice(index+1).some(x=>!/^(\d+(\.\d+)?\s*%)↓?$/.test(x)))return text;
  return rest.join('\n');
}

export function labelFacts(raw:string){
  const value=checkoutText(raw.normalize('NFKC').replace(/~(\d[\d,]*\s*원)~/g,'$1').replace(/\*\*/g,''));
  if(/세트|묶음/.test(value)){
    const prices=Array.from(value.matchAll(/^판매가\s*[:：]?\s*(\d{1,3}(?:,\d{3})+|\d{1,8})\s*원$/gm));
    if(prices.length!==1||/쿠폰|적립|옵션|증정|회원|정기|포인트|구독|최대|부터|선택|조건부|추가금|~|할인\s*코드/.test(value))return [];
    const title=value.split('\n').find(l=>/세트|묶음/.test(l));
    if(!title||!/(?:^|[^\d])2종\s*(?:세트|묶음)/.test(title)||title.split('+').length!==2)return [];
    const amounts=title.split('+').map(s=>singleAmount(s.replace(/2종\s*(?:세트|묶음)/,'').trim()));
    if(!amounts[0]||!amounts[1]||amounts[0].dimension!==amounts[1].dimension)return [];
    const price=Number(prices[0][1].replaceAll(',',''));
    if(!price||value.split('\n').some(s=>/\d\s*원/.test(s)&&!/^(?:소비자가|판매가|정상가|정가|배송비)\s*[:：]?\s*[\d,]+\s*원/.test(s)))return [];
    return ['세트 구성 '+amounts[0].label+' + '+amounts[1].label,'세트 판매가 '+price.toLocaleString('ko-KR')+'원'];
  }
  const amount=singleAmount(value);
  const results:string[]=[];
  if(amount)results.push('용량·중량 '+amount.label);
  const won=Array.from(value.matchAll(/(?:^|[^\d.,-])(\d{1,3}(?:,\d{3})+|\d{1,8})\s*원/g));
  if(won.length!==2||/회원|포인트|쿠폰|적립|구독|정기|옵션|세트|최대|부터|배송|증정|묶음|[+~×]/.test(value)||Array.from(value.matchAll(/\d+(?:\.\d+)?\s*(?:ml|kg|mg|l|g)\b/gi)).length>1)return results;
  const field=(key:string)=>{
    const hits=Array.from(value.matchAll(new RegExp('(?:^|\\s)(?:'+key+')\\s*[:：]?\\s*(\\d{1,3}(?:,\\d{3})+|\\d{1,8})\\s*원','g')));
    return hits.length===1?Number(hits[0][1].replaceAll(',','')):0;
  };
  const listing=field('소비자가|정가|정상가'),sale=field('판매가');
  if(!listing||!sale||sale>=listing||/TOTAL\s*:/i.test(value))return results;
  const percent=(listing-sale)*100/listing;
  results.push('판매가 '+sale.toLocaleString('ko-KR')+'원','가격 차이 '+(listing-sale).toLocaleString('ko-KR')+'원',
    '계산 할인율 '+Number(percent.toFixed(1))+'%');
  const printed=Array.from(value.matchAll(/(?<![\d.,-])(\d{1,3}(?:\.\d+)?)\s*%/g));
  if(printed.length===1&&Number(printed[0][1])<=100){
    results.push('이미지 표기 '+printed[0][1]+'%');
    if(Math.abs(Number(printed[0][1])-percent)>1)results.push('할인 조건 확인 필요');
  }
  return results;
}

export function compareAmount(audit:ProductOfferAudit,printed:string){
  const page=singleAmount(audit.visibleProduct||''),markup=singleAmount(audit.product),image=singleAmount(printed);
  if(!image||!page||!markup||image.dimension!==page.dimension||image.dimension!==markup.dimension)return;
  return {name:'용량·중량',image:image.label,page:page.label,markup:markup.label,
    match:image.amount===page.amount&&image.amount===markup.amount};
}
