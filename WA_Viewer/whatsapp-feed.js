(() => {
  const feedUrl = 'https://script.google.com/macros/s/AKfycbxD73SUQ5tG_SU3WCQpJhtITNWRztKK3P6g29xVgNapxGsT2TsLhzBtLDsEYcxX90LKUw/exec';
  const status = $('status');
  if (!feedUrl.startsWith('https://script.google.com/macros/s/')) {
    status.textContent = 'WhatsApp feed deployment URL is not configured.';
    return;
  }
  let inFlight = false;
  let lastCsv = null;
  let invalidRows = 0;

  function refresh() {
    if (inFlight) return;
    inFlight = true;
    const request = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      byte => byte.toString(16).padStart(2, '0')).join('');
    const url = new URL(feedUrl);
    url.searchParams.set('origin', location.protocol === 'file:' ? 'null' : location.origin);
    url.searchParams.set('request', request);
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.setAttribute('credentialless', '');
    frame.title = 'WhatsApp logs feed';

    function finish(message) {
      inFlight = false;
      clearTimeout(timer);
      window.removeEventListener('message', receive);
      frame.remove();
      status.textContent = message;
    }

    function receive(event) {
      const response = event.data;
      if (!/^https:\/\/(?:script|[\w-]+-script)\.googleusercontent\.com$/.test(event.origin) ||
          response?.request !== request) return;
      if (!Array.isArray(response.rows)) {
        finish('Could not load WhatsApp logs. Showing ' + (lastCsv === null ? 'historical activity.' : 'the last successful data.'));
        return;
      }
      try {
        const csvText = response.rows.map(row => {
          if (!Array.isArray(row) || row.length !== 3 || row.some(value => typeof value !== 'string')) {
            throw new Error('Unexpected log format.');
          }
          return row.map(value => '"' + value.replaceAll('"', '""') + '"').join(',');
        }).join('\n');
        if (csvText !== lastCsv) {
          const result = applySnapshot([csvText], loadRevision);
          if (!result) throw new Error('Refresh superseded.');
          lastCsv = csvText;
          invalidRows = result.invalid;
        }
        finish('WhatsApp logs loaded automatically.' +
          (invalidRows ? ' ' + invalidRows + ' invalid rows skipped.' : ''));
      } catch {
        finish('Could not read WhatsApp logs. Showing ' + (lastCsv === null ? 'historical activity.' : 'the last successful data.'));
      }
    }

    const timer = setTimeout(() => finish('WhatsApp feed timed out. Showing ' + (lastCsv === null ? 'historical activity.' : 'the last successful data.') + ''), 30000);
    window.addEventListener('message', receive);
    frame.src = url.href;
    document.body.append(frame);
  }

  refresh();
  setInterval(refresh, 5 * 60 * 1000);
})();
