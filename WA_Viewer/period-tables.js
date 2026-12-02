// All-campaign period summaries intentionally ignore campaign-view filters.
function calculateAdPeriods(source,grain){
 const groups=new Map();
 for(const row of source){const period=grain==='month'?row.start.slice(0,7):row.start;if(!groups.has(period))groups.set(period,[]);groups.get(period).push(row)}
 return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([period,rows])=>({period,...MI.metrics(rows)}));
}
function renderAdTotals(){
 const source=MI.rows,monthly=$('adTotalsGrain').value==='month',months=[...new Set(source.map(r=>r.start.slice(0,7)))].sort().reverse(),years=[...new Set(months.map(m=>m.slice(0,4)))].sort().reverse();
 leadFillOptions('adTotalsMonth',months,leadMonthLabel);leadFillOptions('adTotalsYear',years,y=>y);
 $('adTotalsMonthControl').hidden=monthly;$('adTotalsYearControl').hidden=!monthly;$('adTotalsPeriodHeading').textContent=monthly?'Month':'Date';$('adTotalsTotalLabel').textContent=monthly?'Yearly Total':'Monthly Total';
 const period=monthly?$('adTotalsYear').value:$('adTotalsMonth').value,selected=source.filter(r=>r.start.startsWith(period)),grouped=calculateAdPeriods(selected,monthly?'month':'day');
 const format=(value,money=false)=>value==null?'—':(money?'Rp ':'')+Number(value).toLocaleString('en-US',{maximumFractionDigits:money?2:0});
 $('adTotalsRows').replaceChildren();
 for(const row of grouped){const tr=document.createElement('tr');let label;if(monthly)label=leadMonthLabel(row.period);else{const [y,m,d]=row.period.split('-').map(Number);label=new Date(y,m-1,d).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})}for(const value of [label,format(row.spend,true),format(row.impressions),format(row.visits),format(row.conversations)]){const cell=document.createElement('td');cell.textContent=value;tr.append(cell)}$('adTotalsRows').append(tr)}
 const total=MI.metrics(selected);for(const [id,key]of [['Spend','spend'],['Impressions','impressions'],['Visits','visits'],['Conversations','conversations']])$('adTotals'+id).textContent=format(total[key],key==='spend');
 $('adTotalsEmpty').hidden=grouped.length>0;
 const dates=selected.map(r=>r.start).sort();$('adTotalsCoverage').textContent=dates.length?'Loaded dates in this selection: '+dates[0]+' → '+dates.at(-1)+'. '+new Set(dates).size+' dates with source records.':'No dates loaded for this selection.';
}
for(const id of ['adTotalsGrain','adTotalsMonth','adTotalsYear'])$(id).onchange=renderAdTotals;
window.addEventListener('marketing-data-changed',renderAdTotals);
renderAdTotals();

// Join the period summaries by date, retaining periods from either source.
function joinMonitoringPeriods(ads, leads) {
  const periods = new Map(ads.map(row => [row.period, row]));
  for (const row of leads) {
    periods.set(row.day, { ...periods.get(row.day), ...row, period: row.day });
  }
  return [...periods.values()].sort((a, b) => a.period.localeCompare(b.period));
}

const combinedAdKeys = ['spend', 'impressions', 'visits', 'conversations'];
const combinedLeadKeys = ['newLeads', 'returning', 'total'];

function appendCombinedCells(row, label, values) {
  const heading = document.createElement('th');
  heading.scope = 'row';
  heading.textContent = label;
  row.append(heading);
  for (const [index, value] of values.entries()) {
    const cell = document.createElement('td');
    const money = index === 0;
    cell.textContent = value == null ? '—' : (money ? 'Rp ' : '') +
      value.toLocaleString('en-US', { maximumFractionDigits: money ? 2 : 0 });
    row.append(cell);
  }
}

let registrationsByDay = null;
let bookingChanged = false;

const registrationFrame = $('registrationApp');
window.addEventListener('message', event => {
  const message = event.data;
  if (message?.type !== 'ledger-registration-counts' ||
      !/^https:\/\/(?:script|[\w-]+-script)\.googleusercontent\.com$/.test(event.origin) ||
      !Array.isArray(message.days)) return;

  const frame = registrationFrame.contentWindow;
  const bookingFrame = $('bookingApp').contentWindow;
  let source = event.source;
  while (source && source !== window && source !== frame && source !== bookingFrame) {
    const parent = source.parent;
    if (parent === source) return;
    source = parent;
  }
  if (!source || (source !== frame && source !== bookingFrame)) return;

  const counts = new Map();
  for (const row of message.days) {
    if (!Array.isArray(row) || row.length !== 2 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(row[0]) ||
        !Number.isSafeInteger(row[1]) || row[1] < 0) return;
    counts.set(row[0], row[1]);
  }
  registrationsByDay = counts;
  if (source === bookingFrame) bookingChanged = true;
  renderCombinedMonitoring();
});
registrationFrame.src = registrationFrame.dataset.src;

function renderCombinedMonitoring() {
  if ($('combinedPanel').hidden) return;

  const monthly = $('combinedGrain').value === 'month';
  const ads = MI.rows;
  const months = [...new Set([
    ...ads.map(row => row.start.slice(0, 7)),
    ...leadCachedMonths.map(row => row.day),
    ...[...(registrationsByDay?.keys() ?? [])].map(day => day.slice(0, 7))
  ])].sort().reverse();
  const years = [...new Set(months.map(month => month.slice(0, 4)))];
  leadFillOptions('combinedMonth', months, leadMonthLabel);
  leadFillOptions('combinedYear', years, year => year);
  $('combinedMonthControl').hidden = monthly;
  $('combinedYearControl').hidden = !monthly;
  $('combinedPeriodHeading').textContent = monthly ? 'Month' : 'Date';

  const selection = $(monthly ? 'combinedYear' : 'combinedMonth').value;
  const selectedAds = ads.filter(row => row.start.startsWith(selection));
  const selectedLeads = (monthly ? leadCachedMonths : leadCachedDays)
    .filter(row => row.day.startsWith(selection));
  const joined = joinMonitoringPeriods(
    calculateAdPeriods(selectedAds, monthly ? 'month' : 'day'),
    selectedLeads
  );

  const registrations = new Map();
  for (const [day, count] of registrationsByDay ?? []) {
    if (!day.startsWith(selection)) continue;
    const period = monthly ? day.slice(0, 7) : day;
    registrations.set(period, (registrations.get(period) ?? 0) + count);
  }
  const periods = new Map(joined.map(row => [row.period, row]));
  for (const period of registrations.keys()) {
    if (!periods.has(period)) periods.set(period, {period});
  }
  const rows = [...periods.values()].sort((a, b) => a.period.localeCompare(b.period));

  const body = $('combinedRows');
  body.replaceChildren();
  for (const row of rows) {
    const tr = document.createElement('tr');
    const label = monthly ? leadMonthLabel(row.period) :
      new Date(row.period + 'T00:00:00Z').toLocaleDateString('en-GB', {
        day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC'
      });
    appendCombinedCells(tr, label, [
      ...[...combinedAdKeys, ...combinedLeadKeys].map(key => row[key]),
      registrationsByDay ? registrations.get(row.period) ?? 0 : null
    ]);
    body.append(tr);
  }

  const adTotals = MI.metrics(selectedAds);
  const leadTotals = combinedLeadKeys.map(key => selectedLeads.length ?
    selectedLeads.reduce((sum, row) => sum + row[key], 0) : null);
  const footer = $('combinedTotal');
  footer.replaceChildren();
  appendCombinedCells(footer, monthly ? 'Yearly Total' : 'Monthly Total', [
    ...combinedAdKeys.map(key => adTotals[key]), ...leadTotals,
    registrationsByDay ? [...registrations.values()].reduce((sum, count) => sum + count, 0) : null
  ]);
  $('combinedEmpty').hidden = rows.length > 0;
  $('combinedContactNote').textContent = monthly
    ? 'Contacts count once per active month. The yearly total sums monthly counts.'
    : 'Contacts count once per active day. The monthly total sums daily counts.';
}

for (const id of ['combinedGrain', 'combinedMonth', 'combinedYear']) {
  $(id).onchange = renderCombinedMonitoring;
}
window.addEventListener('marketing-data-changed', renderCombinedMonitoring);
