// Small deterministic generators shared by every world rule: same text, same world.
export function hash(text){
 let h=2166136261;
 for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}
 return h>>>0;
}
export function random(seed){
 let a=seed;
 return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
}
// weights: [[value,weight],...] and one roll in 0..1.
export function weighted(weights,roll){
 const total=weights.reduce((s,[,w])=>s+w,0);
 let at=roll*total;
 for(const [value,w] of weights){at-=w;if(at<0)return value;}
 return weights.at(-1)?.[0]??null;
}
