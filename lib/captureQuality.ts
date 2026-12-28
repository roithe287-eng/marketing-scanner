export function sparseBody(pixels:Uint8ClampedArray,width:number,height:number){
  if(width<32||height<20||pixels.length!==width*height*4)return true;
  const left=Math.floor(width*0.1),right=width-left;
  let sum=0,squares=0,count=0;
  for(let y=Math.floor(height*0.25);y<Math.floor(height*0.94);y++){
    for(let x=left;x<right;x++){
      const i=(y*width+x)*4;
      const value=(pixels[i]*0.299+pixels[i+1]*0.587+pixels[i+2]*0.114);
      sum+=value;squares+=value*value;count++;
    }
  }
  return !count||squares/count-(sum/count)**2<36;
}
export async function reviewCapture(file:File){
  if(typeof createImageBitmap!=='function')return false;
  const bitmap=await createImageBitmap(file);
  try{
    const canvas=document.createElement('canvas');
    canvas.width=480;canvas.height=300;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)return true;
    ctx.drawImage(bitmap,0,0,480,300);
    return sparseBody(ctx.getImageData(0,0,480,300).data,480,300);
  }finally{bitmap.close()}
}
