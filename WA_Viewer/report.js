/* Reports use a local print document; no contact data leaves the browser. */
const exportFields=[
 ['title','Report title',true],['generated','Export date and time',true],
 ['scope','Date range and scope description',true],['summary','Summary section',true],
 ['unique','Unique contact total',true],['total','Interaction total',true],
 ['firstOverall','Earliest activity',false],['lastOverall','Latest activity',false],
 ['directory','Contact directory',true],['identity','Number / contact name',true],
 ['first','First messaged date',true],['last','Last messaged date',true],
 ['count','Interaction count per contact',true],['times','Times alongside dates',true],
 ['history','Full activity history',false],['historyDate','History dates',true],
 ['historyTime','History times',true],['historyType','Interaction label',false],
 ['note','Data format explanation',true]
];
const exportDialog=document.createElement('dialog');exportDialog.id='exportDialog';exportDialog.setAttribute('aria-labelledby','exportTitle');
exportDialog.innerHTML='<form id="exportForm"><div class="modal-top"><h2 id="exportTitle">Export a PDF report</h2><button type="button" id="exportClose" aria-label="Close export">×</button></div><p>Choose exactly what to include. Your report is created on this device.</p><label class="report-label">Report title<input id="reportTitle" maxlength="160" value="Contact activity report"></label><div class="report-grid"><label class="report-label">Contacts<select id="reportScope"><option value="all">All contacts</option><option value="search">Current search results</option><option value="custom">Choose contacts</option></select></label><label class="report-label">Order<select id="reportOrder"><option value="recent">Latest activity first</option><option value="oldest">First contact first</option><option value="count">Most interactions</option><option value="name">Contact name / number</option></select></label><label class="report-label">From date<input type="date" id="reportFrom"></label><label class="report-label">Through date<input type="date" id="reportTo"></label></div><div id="reportContactSection" hidden><div class="selection-actions"><b>Select contacts</b><button type="button" id="contactAll">Select all</button><button type="button" id="contactNone">Clear</button></div><div id="reportContacts"></div></div><p class="footnote">Date filters apply to every count, first/last timestamp, and history entry in this report. Leave dates blank for all time.</p><div class="selection-actions"><b>Report contents</b><button type="button" id="fieldsAll">Include all</button><button type="button" id="fieldsNone">Exclude all</button></div><div class="report-fields">'+exportFields.map(([id,label,on])=>'<label><input type="checkbox" name="field" value="'+id+'" '+(on?'checked':'')+'>'+label+'</label>').join('')+'</div><div class="report-grid"><label class="report-label">Paper size<select id="reportPaper"><option>A4</option><option>Letter</option></select></label><label class="report-label">Orientation<select id="reportOrientation"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label><label class="report-label">History order<select id="historyOrder"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label><label class="report-check"><input type="checkbox" id="reportMask">Mask phone numbers</label></div><p id="reportPreview" role="status"></p><p id="reportError" role="alert"></p><div class="export-actions"><button type="button" id="exportCancel" class="secondary">Cancel</button><button type="submit" class="primary" id="printReport">Continue to PDF</button></div><p class="footnote">In the print window, choose “Save as PDF”. Turn off browser headers and footers if you do not want the page address or date added.</p></form>';
// Keep export controls and preview in separate, independently scrollable panes.
const exportLayout=document.createElement('div');exportLayout.className='export-layout';
const exportControls=document.createElement('div');exportControls.className='export-controls';
exportControls.append(exportDialog.firstElementChild);
const previewPane=document.createElement('div');previewPane.className='report-preview-pane';
previewPane.innerHTML='<div class="preview-toolbar"><div><b>Live report preview</b><small>Updates as you change export options</small></div><span id="previewPaperLabel">A4 · Portrait</span></div><div class="preview-scroll" id="previewScroll"><div class="preview-sheet" id="previewSheet"><iframe id="reportLiveFrame" title="Live PDF report preview" sandbox="allow-same-origin"></iframe></div></div><p class="preview-caption">Content preview. Final page breaks are applied by your browser when saving as PDF.</p>';
exportLayout.append(exportControls,previewPane);exportDialog.append(exportLayout);
document.body.append(exportDialog);
const liveFrame=$('reportLiveFrame');let previewObserver=null,previewHeight=0,previewWidth=794;
function fitReportPreview(){
 const available=$('previewScroll').clientWidth-36;
 if(available<=0)return;
 const scale=Math.min(1,available/previewWidth);
 liveFrame.style.width=previewWidth+'px';liveFrame.style.height=previewHeight+'px';
 liveFrame.style.transform='scale('+scale+')';
 $('previewSheet').style.width=(previewWidth*scale)+'px';
 $('previewSheet').style.height=(previewHeight*scale)+'px';
}
liveFrame.onload=()=>{
 const doc=liveFrame.contentDocument;if(!doc)return;
 previewObserver?.disconnect();
 const measure=()=>{previewHeight=Math.max(doc.body.scrollHeight+120,Number(liveFrame.dataset.minHeight)||1123);fitReportPreview()};
 measure();previewObserver=new ResizeObserver(measure);previewObserver.observe(doc.body);
};
new ResizeObserver(fitReportPreview).observe($('previewScroll'));
function showLiveReport(html,o){
 const dimensions=o.paper==='Letter'?[816,1056]:[794,1123];
 if(o.orientation==='landscape')dimensions.reverse();
 previewWidth=dimensions[0];previewHeight=dimensions[1];
 liveFrame.dataset.minHeight=String(previewHeight);
 $('previewPaperLabel').textContent=o.paper+' · '+(o.orientation==='landscape'?'Landscape':'Portrait');
 const screenStyle='<style>@media screen{html{background:white}body{margin:0;padding:60px;min-height:'+previewHeight+'px}}</style>';
 liveFrame.srcdoc=html.replace('</head>',screenStyle+'</head>');fitReportPreview();
}
function showPreviewMessage(message,o){
 showLiveReport('<!doctype html><html><head><meta charset="utf-8"><style>body{font:16px Arial;color:#7a8980;line-height:1.6}</style></head><body><h2>No report to preview</h2><p>'+esc(message)+'</p></body></html>',o);
}
function reportOptions(){return {fields:new Set([...exportDialog.querySelectorAll('[name=field]:checked')].map(i=>i.value)),title:$('reportTitle').value,scope:$('reportScope').value,query:$('search').value,selected:new Set([...exportDialog.querySelectorAll('[name=contact]:checked')].map(i=>i.value)),from:$('reportFrom').value,to:$('reportTo').value,order:$('reportOrder').value,historyOrder:$('historyOrder').value,mask:$('reportMask').checked,paper:$('reportPaper').value,orientation:$('reportOrientation').value}}
function reportData(source,o){
 if(o.from&&o.to&&o.from>o.to)throw Error('The start date must be on or before the end date.');
 const from=o.from?Date.parse(o.from+'T00:00:00+07:00'):-Infinity,to=o.to?Date.parse(o.to+'T00:00:00+07:00'):Infinity;
 const end=o.to?to+86400000:Infinity;
 const map=new Map();
 for(const r of source){const key=normalize(r.contact);if(r.at<from||r.at>=end)continue;if(o.scope==='search'&&!waSearchMatches(r.contact,o.query))continue;if(o.scope==='custom'&&!o.selected.has(key))continue;if(!map.has(key))map.set(key,{contact:r.contact,items:[]});map.get(key).items.push(r)}
 const list=[...map.values()].map(g=>{g.items.sort((a,b)=>b.at-a.at);return {...g,first:g.items.at(-1).at,last:g.items[0].at}});
 list.sort((a,b)=>o.order==='count'?b.items.length-a.items.length:o.order==='oldest'?a.first-b.first:o.order==='name'?a.contact.localeCompare(b.contact):b.last-a.last);return list
}
function maskedContact(s){if(!/^\+?[\d\s().-]+$/.test(s))return s;let remaining=s.replace(/\D/g,'').length-4;return s.replace(/\d/g,c=>remaining-->0?'*':c)}
function reportHTML(list,o){
 const f=o.fields,has=id=>f.has(id),showContact=(g,i)=>has('identity')?esc(o.mask?waContactText(g.contact).replace(/\+\d[\d\s()-]{5,}\d/g,n=>maskedContact(n)):waContactText(g.contact)):'Contact '+(i+1),stamp=at=>esc(date(at)+(has('times')?' '+time(at):''));
 const total=list.reduce((n,g)=>n+g.items.length,0);let body='';
 if(has('title')&&o.title.trim())body+='<h1>'+esc(o.title)+'</h1>';
 if(has('generated'))body+='<p>Exported '+esc(date(Date.now())+' '+time(Date.now()))+'</p>';
 if(has('scope'))body+='<p>Period: '+esc(o.from||'All dates')+' to '+esc(o.to||'latest')+' | Scope: '+esc(o.scope==='search'?'Current search results':o.scope==='custom'?'Selected contacts':'All contacts')+'</p>';
 if(has('summary')){const items=[];if(has('unique'))items.push(['Unique contacts',list.length]);if(has('total'))items.push(['Logged interactions',total]);if(has('firstOverall'))items.push(['Earliest activity',stamp(list.reduce((n,g)=>Math.min(n,g.first),Infinity))]);if(has('lastOverall'))items.push(['Latest activity',stamp(list.reduce((n,g)=>Math.max(n,g.last),-Infinity))]);if(items.length)body+='<h2>Summary</h2><dl>'+items.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'}
 if(has('directory')){const cols=[...(has('identity')?[['Number / contact',(g,i)=>showContact(g,i)]]:[]),...(has('first')?[['First messaged',g=>stamp(g.first)]]:[]),...(has('last')?[['Last messaged',g=>stamp(g.last)]]:[]),...(has('count')?[['Interactions',g=>g.items.length]]:[])];if(cols.length)body+='<h2>Contact directory</h2><table><thead><tr>'+cols.map(c=>'<th>'+c[0]+'</th>').join('')+'</tr></thead><tbody>'+list.map((g,i)=>'<tr>'+cols.map(c=>'<td>'+c[1](g,i)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'}
 if(has('history')&&(has('historyDate')||has('historyTime')||has('historyType'))){body+='<h2>Activity history</h2>';for(const [i,g]of list.entries()){const events=o.historyOrder==='oldest'?[...g.items].reverse():g.items;body+='<h3>'+showContact(g,i)+'</h3><table><thead><tr>'+(has('historyDate')?'<th>Date</th>':'')+(has('historyTime')?'<th>Time</th>':'')+(has('historyType')?'<th>Activity</th>':'')+'</tr></thead><tbody>'+events.map(r=>'<tr>'+(has('historyDate')?'<td>'+esc(date(r.at))+'</td>':'')+(has('historyTime')?'<td>'+esc(time(r.at))+'</td>':'')+(has('historyType')?'<td>'+esc(r.direction==='received'?'Received message':r.direction==='sent'?'Sent message':'Logged interaction')+'</td>':'')+'</tr>').join('')+'</tbody></table>'}}
 if(has('note'))body+='<p class="note">Historical messages and current notification rows are combined. History retains sent/received direction. Notification CSV rows do not distinguish calls from messages. Times are shown in Jakarta (UTC+7).</p>';
 if(!body.trim())throw Error('Select at least one report detail to include.');
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>'+esc(has('title')?o.title:'Report')+'</title><style>@page{size:'+o.paper+' '+o.orientation+';margin:16mm}*{box-sizing:border-box}body{font:11px Arial,sans-serif;color:#253a2d;margin:0;line-height:1.5}h1{font-size:25px;margin:0 0 10px}h2{font-size:16px;margin-top:26px;border-bottom:1px solid #d9e4dc;padding-bottom:8px;break-after:avoid}h3{font-size:12px;margin-top:20px;break-after:avoid}p{color:#6f7e73;font-size:10px}dl{display:flex;flex-wrap:wrap;gap:18px}dl div{padding:10px;background:#f1f5f2;min-width:125px}dt{font-size:10px;color:#6f7e73}dd{margin:5px 0 0;font-size:15px}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:10px;margin:10px 0 20px}thead{display:table-header-group}th{text-align:left;background:#eef4ef;color:#52705a}th,td{padding:9px;border-bottom:1px solid #e1e8e2;overflow-wrap:anywhere}tr{break-inside:avoid}.note{margin-top:24px;border-top:1px solid #e1e8e2;padding-top:12px}</style></head><body>'+body+'</body></html>'
}
function updateReportPreview(){
 const o=reportOptions();
 try{
  const list=reportData(records,o);
  $('reportPreview').textContent=list.length+' contacts · '+list.reduce((n,g)=>n+g.items.length,0)+' interactions in this report';
  if(!list.length)throw Error('No interactions match your export filters.');
  const html=reportHTML(list,o);
  $('reportError').textContent='';$('printReport').disabled=false;showLiveReport(html,o);
 }catch(e){
  $('reportPreview').textContent='Adjust the options to preview your report.';$('reportError').textContent=e.message;$('printReport').disabled=true;showPreviewMessage(e.message,o);
 }
}
$('export').onclick=()=>{$('reportContacts').replaceChildren();for(const g of groups()){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.name='contact';input.value=normalize(g.contact);input.checked=true;label.append(input,document.createTextNode(waContactText(g.contact)));$('reportContacts').append(label)}exportDialog.showModal();updateReportPreview()};
$('exportClose').onclick=$('exportCancel').onclick=()=>exportDialog.close();
$('reportScope').onchange=()=>{$('reportContactSection').hidden=$('reportScope').value!=='custom';updateReportPreview()};
for(const [id,selector,checked]of [['fieldsAll','[name=field]',true],['fieldsNone','[name=field]',false],['contactAll','[name=contact]',true],['contactNone','[name=contact]',false]])$(id).onclick=()=>{exportDialog.querySelectorAll(selector).forEach(i=>i.checked=checked);updateReportPreview()};
exportDialog.addEventListener('input',updateReportPreview);exportDialog.addEventListener('change',updateReportPreview);
$('exportForm').onsubmit=e=>{e.preventDefault();try{const o=reportOptions(),list=reportData(records,o);if(!list.length)throw Error('No interactions match your export filters.');const html=reportHTML(list,o);document.getElementById('printFrame')?.remove();const frame=document.createElement('iframe');frame.id='printFrame';frame.title='PDF report';frame.style.cssText='position:fixed;width:1px;height:1px;left:-10000px;top:0;border:0';frame.onload=()=>{try{frame.contentWindow.focus();frame.contentWindow.print()}catch{$('reportError').textContent='Your browser could not open the print window. Allow printing and try again.'}};frame.srcdoc=html;document.body.append(frame)}catch(err){$('reportError').textContent=err.message}};