// Classification always uses first messaged across the entire loaded snapshot.
const leadDateFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}),leadDateCache=new Map();
function leadDay(at){if(leadDateCache.has(at))return leadDateCache.get(at);const parts=leadDateFormatter.formatToParts(new Date(at)),get=k=>parts.find(p=>p.type===k).value,value=get('year')+'-'+get('month')+'-'+get('day');leadDateCache.set(at,value);return value}
function calculateLeadDays(source){
 const first=new Map(),active=new Map();
 for(const r of source){
  if(r.leadEligible===false)continue;
  const key=normalize(r.contact),day=leadDay(r.at);
  if(!first.has(key)||day<first.get(key))first.set(key,day);
  if(!active.has(day))active.set(day,new Set());
  active.get(day).add(key);
 }
 return [...active].sort(([a],[b])=>a.localeCompare(b)).map(([day,contacts])=>{
  let newLeads=0;for(const key of contacts)if(first.get(key)===day)newLeads++;
  return {day,newLeads,returning:contacts.size-newLeads,total:contacts.size};
 });
}
function leadMonthRows(days,month){return days.filter(d=>d.day.slice(0,7)===month)}
// Monthly reports deduplicate contacts within each month, using first-ever loaded history.
function calculateLeadMonths(source){
 const first=new Map(),active=new Map();
 for(const r of source){
  if(r.leadEligible===false)continue;const key=normalize(r.contact),day=leadDay(r.at),month=day.slice(0,7);if(!first.has(key)||day<first.get(key))first.set(key,day);if(!active.has(month))active.set(month,new Set());active.get(month).add(key)}
 return [...active].sort(([a],[b])=>a.localeCompare(b)).map(([month,contacts])=>{let newLeads=0;for(const key of contacts)if(first.get(key).slice(0,7)===month)newLeads++;return {day:month,newLeads,returning:contacts.size-newLeads,total:contacts.size}})
}
function leadFillOptions(id,values,label){const select=$(id),previous=select.value;select.replaceChildren();for(const value of values){const option=document.createElement('option');option.value=value;option.textContent=label(value);select.append(option)}if(values.includes(previous))select.value=previous;select.disabled=!values.length}
function leadMonthLabel(month){const [year,m]=month.split('-').map(Number);return new Date(year,m-1,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'})}
let leadCachedSource=null,leadCachedDays=[],leadCachedMonths=[];
function renderLeads(){
 if(leadCachedSource!==records){leadCachedSource=records;leadCachedDays=calculateLeadDays(records);leadCachedMonths=calculateLeadMonths(records)}
 if(typeof renderCombinedMonitoring==='function')renderCombinedMonitoring();
 const monthly=$('leadGrain').value==='month',days=leadCachedDays,months=[...new Set(days.map(d=>d.day.slice(0,7)))].sort().reverse(),years=[...new Set(months.map(m=>m.slice(0,4)))].sort().reverse();
 leadFillOptions('leadMonth',months,leadMonthLabel);leadFillOptions('leadYear',years,y=>y);
 $('leadMonthControl').hidden=monthly;$('leadYearControl').hidden=!monthly;$('leadPeriodHeading').textContent=monthly?'Month':'Date';$('leadTotalLabel').textContent=monthly?'Yearly Total':'Monthly Total';
 const rows=monthly?leadCachedMonths.filter(r=>r.day.slice(0,4)===$('leadYear').value):leadMonthRows(days,$('leadMonth').value);
 $('leadRows').replaceChildren();for(const row of rows){const tr=document.createElement('tr');let label;if(monthly)label=leadMonthLabel(row.day);else{const [year,month,d]=row.day.split('-').map(Number);label=new Date(year,month-1,d).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})}for(const value of [label,row.newLeads,row.returning,row.total]){const td=document.createElement('td');td.textContent=String(value);tr.append(td)}$('leadRows').append(tr)}
 $('leadNewTotal').textContent=rows.reduce((n,r)=>n+r.newLeads,0);$('leadReturningTotal').textContent=rows.reduce((n,r)=>n+r.returning,0);$('leadTotal').textContent=rows.reduce((n,r)=>n+r.total,0);$('leadEmpty').hidden=rows.length>0;
 $('leadDefinition').textContent=monthly?'Each contact counts once per active month. New Leads: first messaged during that month. Returning Contacts: first messaged before that month. Yearly totals sum monthly counts, so a returning contact can appear in several months; they are not yearly unique-contact totals.':'New Leads: first messaged that day. Returning Contacts: first messaged earlier and active that day. Each contact counts once per day. Monthly totals sum daily counts; they are not monthly unique-contact totals.';
}
function switchWorkspaceTab(view){
 const wasBooking=!$('bookingPanel').hidden;
 for(const key of workspaceViews){
  const active=view===key;$(key==='activity'?'activityPanel':key+'Panel').hidden=!active;
  const tab=$(key==='activity'?'activityTab':key+'Tab');tab.setAttribute('aria-selected',String(active));tab.classList.toggle('active',active);tab.tabIndex=active?0:-1;
  if(active)$('currentViewLabel').textContent=tab.textContent;
 }
 if(view==='booking' && !wasBooking) $('bookingApp').src=$('bookingApp').dataset.src;
 if(view==='registration' && bookingChanged){
  bookingChanged=false;
  $('registrationApp').src=$('registrationApp').dataset.src;
 }
 if(view==='leads')renderLeads();
 if(view==='combined')renderCombinedMonitoring();
 if(view==='adTotals'&&typeof renderAdTotals==='function')renderAdTotals();
}
const workspaceViews=["activity","leads","adTotals","combined","registration","booking","ads","campaigns","compare"];
const mobileWorkspace = matchMedia('(max-width: 760px)');
const workspaceSidebar = $('workspaceSidebar');
const workspaceMenu = $('workspaceMenu');
const workspaceBackdrop = $('workspaceBackdrop');
const workspaceMain = document.querySelector('main');

function setWorkspaceMenu(open, restoreFocus = false) {
 const visible = mobileWorkspace.matches && open;
 workspaceMain.inert = visible;
 workspaceSidebar.inert = mobileWorkspace.matches && !visible;
 workspaceBackdrop.hidden = !visible;
 document.body.classList.toggle('workspace-menu-open', visible);
 workspaceMenu.setAttribute('aria-expanded', String(visible));
 if(visible) workspaceSidebar.querySelector('[aria-selected="true"]').focus();
 else if(restoreFocus && mobileWorkspace.matches) workspaceMenu.focus();
}
workspaceMenu.onclick = () => setWorkspaceMenu(true);
$('workspaceClose').onclick = () => setWorkspaceMenu(false, true);
workspaceBackdrop.onclick = () => setWorkspaceMenu(false, true);
document.addEventListener('keydown', event => {
 if(event.key === 'Escape' && !workspaceBackdrop.hidden) setWorkspaceMenu(false, true);
});
mobileWorkspace.addEventListener('change', () => setWorkspaceMenu(false));
setWorkspaceMenu(false);

for(const [i,view] of workspaceViews.entries()){
 const tab=$(view+'Tab');tab.onclick=()=>{switchWorkspaceTab(view);if(!workspaceBackdrop.hidden)setWorkspaceMenu(false,true)};
 tab.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?workspaceViews.length-1:(i+(e.key==='ArrowRight'?1:workspaceViews.length-1))%workspaceViews.length;switchWorkspaceTab(workspaceViews[next]);$(workspaceViews[next]+'Tab').focus()}};
}
for(const id of ['leadGrain','leadMonth','leadYear'])$(id).onchange=renderLeads;
renderLeads();
