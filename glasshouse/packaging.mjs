import * as THREE from 'three';
import {products,productDetails} from './catalog.mjs';

// These are the showroom's legible digital labels. Source photography remains
// untouched and is available from each product's details panel.
const names=[['REPAIR','SHAMPOO'],['HAIR','MASK'],['LEAVE-IN','HAIR MASK'],['HAIR','MIST'],['THERMO-SHIELD','PRIMER'],['WASH','FOAM'],['TONER'],['HYDRATING','CREAM'],['BODY','LOTION']];
const groups=['HAIR CARE','RINSE-OFF','LEAVE-IN','HAIR CARE','HAIR CARE','FACE CLEANSING','FACE CLEANSING','HAND & FACE','BODY CARE'];
const ink='#3d2548',muted='#65516e',silver='#b3a6bd';
function spaced(ctx,text,x,y,size,gap){ctx.font=size+'px Georgia, serif';const widths=[...text].map(c=>ctx.measureText(c).width),total=widths.reduce((a,b)=>a+b,0)+(text.length-1)*gap;let left=x-total/2;ctx.textAlign='left';for(let i=0;i<text.length;i++){ctx.fillText(text[i],left,y);left+=widths[i]+gap;}ctx.textAlign='center';}
function fit(ctx,text,maxWidth,size,family,weight='normal'){do{ctx.font=weight+' '+size+'px '+family;size--;}while(ctx.measureText(text).width>maxWidth&&size>18);}
export function createPackagingTextures(maxAnisotropy=8){
  return products.map((p,i)=>{
    const jar=p.kind==='jar',width=jar?1280:768,height=jar?720:1152,canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const c=canvas.getContext('2d'),info=productDetails[p.id];
    c.fillStyle=jar?'#e7dbef':'#eee5f4';c.fillRect(0,0,width,height);c.strokeStyle=silver;c.lineWidth=3;c.strokeRect(24,24,width-48,height-48);c.lineWidth=1;c.strokeRect(34,34,width-68,height-68);c.textAlign='center';c.textBaseline='alphabetic';
    if(jar){
      c.fillStyle=ink;spaced(c,'VIOLET',width/2,150,103,9);spaced(c,'DAY',width/2,206,33,20);
      c.strokeStyle=silver;c.beginPath();c.moveTo(width*.19,245);c.lineTo(width*.81,245);c.stroke();
      fit(c,'HAIR MASK',width*.81,142,'Georgia, serif','700');c.fillText('HAIR MASK',width/2,408);
      spaced(c,'RINSE-OFF',width/2,476,42,8);c.direction='rtl';fit(c,p.fa,width*.78,72,'Vazir, sans-serif','600');c.fillText(p.fa,width/2,572);c.direction='ltr';
      c.fillStyle=ink;c.font='48px Georgia, serif';c.fillText(info.volumeMl+' ml',width/2,649);
    }else{
      c.fillStyle=ink;c.font='italic 154px Georgia, serif';c.fillText('V',width/2,196);spaced(c,'VIOLET',width/2,286,92,8);spaced(c,'DAY',width/2,346,33,20);
      c.strokeStyle=silver;c.beginPath();c.moveTo(width*.20,391);c.lineTo(width*.80,391);c.stroke();
      const lines=names[i],start=lines.length===1?612:558;
      for(const [j,line] of lines.entries()){fit(c,line,width*.84,i===4?78:110,'Georgia, serif','700');c.fillText(line,width/2,start+j*116);}
      c.fillStyle=muted;spaced(c,groups[i],width/2,lines.length===1?714:755,40,i===2?3:4);
      c.direction='rtl';c.fillStyle=ink;fit(c,p.fa,width*.80,62,'Vazir, sans-serif','600');c.fillText(p.fa,width/2,899);c.direction='ltr';
      c.strokeStyle=silver;c.beginPath();c.moveTo(width*.30,965);c.lineTo(width*.70,965);c.stroke();c.fillStyle=ink;c.font='60px Georgia, serif';c.fillText(info.volumeMl+' ml',width/2,1044);
    }
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,maxAnisotropy);texture.userData={productId:p.id,digitalLabel:true,width,height};return texture;
  });
}
