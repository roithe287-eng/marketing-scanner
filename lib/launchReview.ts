import type {PageAction} from './pageActions';
import type {InterfaceAction} from './interfaceActions';
import type {BriefRole} from './scannerBrief';

type Check=PageAction|InterfaceAction;
const stages=[
 {title:'광고와 첫 화면',effect:'광고에서 본 혜택과 조건을 방문 직후 찾을 수 있습니다.',
  keys:['heading','title','description','repeat','reading','share-copy','share-title','share-desc','share-image']},
 {title:'모바일에서 읽기',effect:'작은 화면에서 내용을 읽고 다음 버튼을 찾기 쉬워집니다.',
  keys:['screen','zoom','space','sequence','empty-heading','images','source','image-name','landmark','lang']},
 {title:'문의·구매로 이동',effect:'버튼을 누른 뒤 목적지와 입력 방법을 알아보기 쉬워집니다.',
  keys:['goal','destination','submit','anchor','button-name','link-name','labels','placeholder','fields','links','completion']},
];
export function checkOwner(id:string):BriefRole{
 if(['reading','images','space','source','share-image','image-name'].includes(id))return '디자이너';
 if(['screen','zoom','lang','landmark','sequence','empty-heading','unique-id','destination','anchor','link-name','button-name',
    'submit','placeholder','canonical','index','structured','fields','completion'].includes(id))return '개발자';
 return '마케터';
}
/** Counts describe observed markup only. Never estimate spend, conversions or a score. */
export function launchReview(rows:Check[]){
 const lookup=new Map(rows.map(v=>[v.id,v]));
 return stages.map(({title,effect,keys})=>{
   const checks=keys.flatMap(key=>lookup.get(key)||[]);
   const needs=checks.filter(row=>row.state==='check');
   const manual=checks.filter(row=>row.state==='manual');
   const item=needs[0]??manual[0];
   return {title,effect,total:checks.length,count:needs.length,manual:manual.length,item,
     owner:item?checkOwner(item.id):undefined};
 }).filter(stage=>stage.total);
}
