(() => {
  const reports = {
    leads: 'lead-monitoring',
    adTotals: 'ads-monitoring',
    combined: 'combined-monitoring'
  };
  const number = /^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/;

  function numericCell(cell) {
    const text = cell.textContent.trim();
    if (text === '-') return '';
    const amount = text.replace(/^Rp\s+/, '');
    return number.test(amount) ? Number(amount.replaceAll(',', '')) : text;
  }

  function monitoringReport(view) {
    const table = $(view + 'Panel').querySelector('table.lead-table');
    const columns = Array.from(table.tHead.rows[0].cells, (cell, index) => [index, cell.textContent.trim()]);
    const rows = Array.from(table.rows).slice(1).map(row =>
      Array.from(row.cells, (cell, index) => index === 0 ? cell.textContent.trim() : numericCell(cell)));
    const filterPrefix = view === 'leads' ? 'lead' : view;
    const monthly = $(filterPrefix + 'Grain').value === 'month';
    const selection = $(filterPrefix + (monthly ? 'Year' : 'Month')).value;
    return {columns, rows, name: reports[view] + (selection ? '-' + selection : '')};
  }

  function activityReport() {
    const query = $('search').value;
    const sort = $('sort').value;
    const contacts = groups().filter(group => waSearchMatches(group.contact, query));
    contacts.sort((a, b) => sort === 'count' ? b.items.length - a.items.length :
      sort === 'oldest' ? a.first - b.first : b.last - a.last);
    const rows = contacts.map(group => {
      const contact = waIdentity(group.contact);
      return [contact.name, contact.number, date(group.first), time(group.first),
        date(group.last), time(group.last), group.items.length];
    });
    const columns = ['Contact', 'Phone Number', 'First Messaged Date', 'First Messaged Time',
      'Last Messaged Date', 'Last Messaged Time', 'Interactions'].map((label, index) => [index, label]);
    return {columns, rows, name: 'contact-activity'};
  }

  for (const button of document.querySelectorAll('[data-xlsx-view]')) {
    button.onclick = () => {
      const view = button.dataset.xlsxView;
      const report = view === 'activity' ? activityReport() : monitoringReport(view);
      fiDownload(xlsx(report), report.name + '.xlsx');
    };
  }
})();
