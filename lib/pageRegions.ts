import type {CheerioAPI} from 'cheerio';
import type {Element} from 'domhandler';

const chromeToken=/(?:^|[\s_-])(?:gnb|lnb|snb|nav|navigation|navbar|menu|header|footer|breadcrumb|cookie|popup|modal)(?:$|[\s_-])/i;

/** Container semantics, excluding document-wide CMS state classes such as mobile-nav-on. */
export function pageRegion($:CheerioAPI,element:Element):'head'|'header'|'nav'|'main'|'footer'|'body'{
  for(let node:Element|null=element;node?.tagName;node=node.parent as Element|null){
    const tag=node.tagName;
    if(!tag||tag==='body'||tag==='html')continue;
    const role=node.attribs.role;
    if(role==='navigation'||tag==='nav')return 'nav';
    if(tag==='head'||tag==='header'||tag==='footer')return tag;
    const token=`${node.attribs.id||''} ${node.attribs.class||''}`;
    if(chromeToken.test(token))return /(?:^|[\s_-])footer(?:$|[\s_-])/i.test(token)?'footer':/(?:^|[\s_-])header(?:$|[\s_-])/i.test(token)?'header':'nav';
    if(tag==='main'||role==='main')return 'main';
  }
  return 'body';
}

/** Build once per immutable DOM pass, after cleanup. Includes the element itself
 * just like closest(). No cross-request references or global selector caches. */
export function within($:CheerioAPI,selector:string){
  const matches=new Set($(selector).toArray());
  return (element:Element)=>{
    if(!matches.size)return false;
    for(let node:Element|null=element;node?.tagName;node=node.parent as Element|null)
      if(matches.has(node))return true;
    return false;
  };
}
