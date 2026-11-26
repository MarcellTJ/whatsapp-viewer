// Local XLSX reader: ZIP central directory + standard SpreadsheetML. No network dependencies.
async function readAdsWorkbook(buffer){
 const data=new Uint8Array(buffer),v=new DataView(buffer),decoder=new TextDecoder();let end=data.length-22;
 while(end>=Math.max(0,data.length-65557)&&v.getUint32(end,true)!==0x06054b50)end--;
 if(end<0||v.getUint32(end,true)!==0x06054b50)throw Error('This is not a valid XLSX file.');
 const files=new Map();let pos=v.getUint32(end+16,true);
 for(let i=0;i<v.getUint16(end+10,true);i++){
  if(v.getUint32(pos,true)!==0x02014b50)throw Error('Invalid Excel archive.');
  const method=v.getUint16(pos+10,true),size=v.getUint32(pos+20,true),unpacked=v.getUint32(pos+24,true),len=v.getUint16(pos+28,true),extra=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true),offset=v.getUint32(pos+42,true),name=decoder.decode(data.slice(pos+46,pos+46+len));
  files.set(name,{method,size,unpacked,offset});pos+=46+len+extra+comment;
 }
 async function xml(name){const f=files.get(name);if(!f)throw Error('Missing worksheet data: '+name);if(f.unpacked>30e6)throw Error('Worksheet is too large.');const start=f.offset+30+v.getUint16(f.offset+26,true)+v.getUint16(f.offset+28,true);let bytes=data.slice(start,start+f.size);if(f.method===8)bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());else if(f.method!==0)throw Error('Unsupported Excel compression.');const doc=new DOMParser().parseFromString(decoder.decode(bytes),'application/xml');if(doc.querySelector('parsererror'))throw Error('Invalid worksheet XML.');return doc}
 const texts=el=>Array.from(el.getElementsByTagName('t'),t=>t.textContent).join('');
 const strings=files.has('xl/sharedStrings.xml')?Array.from((await xml('xl/sharedStrings.xml')).getElementsByTagName('si'),texts):[];
 const book=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels');
 for(const sheet of book.getElementsByTagName('sheet')){
  const id=sheet.getAttribute('r:id'),rel=Array.from(rels.getElementsByTagName('Relationship')).find(r=>r.getAttribute('Id')===id);if(!rel)continue;
  const target=rel.getAttribute('Target'),path=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');const rows=[];
  for(const row of (await xml(path)).getElementsByTagName('row')){const values=[];for(const cell of row.getElementsByTagName('c')){let col=0;for(const c of (cell.getAttribute('r')||'A').match(/[A-Z]+/)[0])col=col*26+c.charCodeAt(0)-64;const value=cell.getElementsByTagName('v')[0]?.textContent;values[col-1]=cell.getAttribute('t')==='s'?strings[Number(value)]:cell.getAttribute('t')==='inlineStr'?texts(cell):value??''}rows.push(values)}
  const header=rows.findIndex(r=>r.some(h=>/^(nama kampanye|campaign name|jumlah yang dibelanjakan.*|amount spent.*)$/i.test(String(h))));if(header>=0)return rows.slice(header);
 }
 throw Error('No Meta Ads header row was found. Include Campaign name / Nama kampanye and Amount spent / Jumlah yang dibelanjakan.');
}

// Local Excel ZIP helpers, reused from the previous report module.
function adsXml(v){return String(v).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]))}
function adsCol(i){let s='';for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s}
function adsCrc(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^(crc&1?0xedb88320:0)}return (crc^0xffffffff)>>>0}
function adsZip(files){const encoder=new TextEncoder(),chunks=[],central=[];let offset=0;for(const [name,text]of Object.entries(files)){const n=encoder.encode(name),b=encoder.encode(text),crc=adsCrc(b),local=new Uint8Array(30+n.length),v=new DataView(local.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,crc,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);local.set(n,30);chunks.push(local,b);const c=new Uint8Array(46+n.length),cv=new DataView(c.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint32(16,crc,true);cv.setUint32(20,b.length,true);cv.setUint32(24,b.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);c.set(n,46);central.push(c);offset+=local.length+b.length}const end=new Uint8Array(22),ev=new DataView(end.buffer),size=central.reduce((n,b)=>n+b.length,0);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,central.length,true);ev.setUint16(10,central.length,true);ev.setUint32(12,size,true);ev.setUint32(16,offset,true);return new Blob([...chunks,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
function fiDownload(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
