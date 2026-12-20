 let running=0;const queue=[];
 const next=()=>{while(running<5&&queue.length){running++;queue.shift()();}};
 window.unpackAsset=async function(path,signal){
  const file=packed[path];
  if(!file)throw Error('없는 파일 · '+path);
  signal?.throwIfAborted?.();
  await new Promise(ok=>{queue.push(ok);next();});
  try {
   signal?.throwIfAborted?.();
   const node=document.getElementById(file[0]);
   if(!node)throw Error('파일을 끝까지 내려받아 주세요. '+path);
   const raw=node.textContent;
   let bytes;
   if(typeof Uint8Array.fromBase64==='function') bytes=Uint8Array.fromBase64(raw);
   else {
    const bin=atob(raw);bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
   }
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
   const ab=await new Response(stream).arrayBuffer();
   signal?.throwIfAborted?.();
   if(ab.byteLength!==file[1])throw Error('파일 길이가 일치하지 않습니다. '+path);
   return ab;
  }finally{running--;next();}
 }
