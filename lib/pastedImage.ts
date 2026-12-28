// Support raster clipboard data from screenshot and design tools. Never fetch URLs.
export function inlineRaster(input:string){
  if(input.length>11_185_000)return;
  const match=input.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if(!match)return;
  try{
    const raw=atob(match[2]);
    if(raw.length>8*1024*1024||!(match[1]==='jpeg'?raw.startsWith('\xff\xd8\xff'):
      match[1]==='png'?raw.startsWith('\x89PNG\r\n\x1a\n'):raw.startsWith('RIFF')&&raw.slice(8,12)==='WEBP'))return;
    return new File([Uint8Array.from(raw,c=>c.charCodeAt(0))],'capture.'+match[1],{type:'image/'+match[1]});
  }catch{return;}
}
