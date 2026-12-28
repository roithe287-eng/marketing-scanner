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
    !/할인|쿠폰|회원|정가|정기|특가|적립|부터|최대|배송|%/.test(printed);
  if(!comparable)return;
  const won=Number(prices[0][1].replace(/,/g,''));
  return [
    {name:'용량·중량',image:image.label,page:fromPage.label,markup:fromSchema.label,
      match:image.amount===fromPage.amount&&image.amount===fromSchema.amount},
    {name:'판매가(원)',image:String(won),page:price.page,markup:price.markup,
      match:won===Number(price.page)&&won===Number(price.markup)},
  ];
}
