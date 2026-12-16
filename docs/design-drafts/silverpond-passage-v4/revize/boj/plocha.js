// The book measures the actual iframe, in layout CSS pixels. A sandboxed
// child can report the physical backing size on a high-density display.
// Its canvas and its DOM buttons must use the same parent rectangle.
export function fitSurface(size){
 if(!size)return;
 const {width:w,height:h}=size;
 if(![w,h].every(n=>Number.isSafeInteger(n)&&n>0&&n<=16384))return;
 const root=document.documentElement;
 const mismatch=Math.abs(innerWidth-w)>1||Math.abs(innerHeight-h)>1;
 const width=mismatch?w+'px':'',height=mismatch?h+'px':'';
 if(root.style.width===width&&root.style.height===height)return;
 root.style.width=width;
 root.style.height=height;
 window.dispatchEvent(new Event('resize'));
}
