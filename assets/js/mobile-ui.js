(function () {
  if (document.getElementById('gentMobileUiStyle')) return;

  // 1. Mobile viewport scaling lock (zoom control)
  var vp = document.querySelector('meta[name="viewport"]');
  if (!vp) {
    vp = document.createElement('meta');
    vp.name = 'viewport';
    document.head.appendChild(vp);
  }
  vp.content = 'width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover';

  // 2. Heavy Mobile First CSS adjustments
  var st = document.createElement('style');
  st.id = 'gentMobileUiStyle';
  st.textContent =
    /* Global scroll & lock reset */
    'html, body { max-width: 100vw !important; overflow-x: hidden !important; -webkit-tap-highlight-color: transparent; }' +
    '* { box-sizing: border-box; }' +
    'input, select, textarea { font-size: 16px !important; }' +
    'button, a { touch-action: manipulation; }' +

    '@media (max-width: 640px) {' +
      /* Keep top sticky bar always on top */
      '#soloOwnerBar { position: sticky !important; top: 0 !important; z-index: 99999 !important; padding: 6px 8px !important; }' +
      '#soloOwnerBar > div { gap: 6px !important; }' +
      '#soloOwnerBar strong { font-size: 12px !important; }' +
      '#waAlertTxt { font-size: 10px !important; }' +
      '#soloOwnerBar div[style*="display:flex"] { gap: 4px !important; width: 100% !important; justify-content: space-between !important; }' +
      '#soloOwnerBar button, #soloOwnerBar a { padding: 6px 8px !important; font-size: 10px !important; flex: 1 1 23% !important; white-space: nowrap !important; }' +

      /* Small banner adjustment */
      '#adminStylePhotoBar { font-size: 11px !important; padding: 4px 8px !important; }' +

      /* Shrink GENT & CO / Owner Email titles */
      'h1, .text-3xl, .text-4xl { font-size: 20px !important; line-height: 1.2 !important; margin-bottom: 4px !important; }' +
      'p, .text-sm { font-size: 11px !important; margin-bottom: 8px !important; }' +
      '.space-y-6 > *, .py-6 { padding-top: 8px !important; padding-bottom: 8px !important; }' +

      /* 2x2 Grid for Dashboard statistics cards (₹676, ₹2,270, 14, 13 etc) */
      '.grid-cols-1, .grid-cols-2, .grid-cols-3, [class*="grid-cols"] {' +
        'display: grid !important;' +
        'grid-template-columns: repeat(2, 1fr) !important;' +
        'gap: 8px !important;' +
        'margin-bottom: 12px !important;' +
      '}' +

      /* Style individual dashboard cards to be compact */
      '.grid-cols-1 > div, .grid-cols-2 > div, [class*="grid-cols"] > div, .bg-white {' +
        'padding: 10px 8px !important;' +
        'border-radius: 8px !important;' +
        'border: 1px solid rgba(197,160,89,0.2) !important;' +
        'box-shadow: 0 1px 3px rgba(0,0,0,0.05) !important;' +
        'margin-bottom: 0 !important;' +
      '}' +

      /* Force title and small numbers to look tight & align correctly */
      '.grid-cols-1 h3, .grid-cols-1 div, .bg-white div, .bg-white p {' +
        'font-size: 10px !important;' +
        'text-transform: uppercase !important;' +
        'margin: 0 !important;' +
        'line-height: 1.1 !important;' +
      '}' +
      '.grid-cols-1 p, .grid-cols-1 span, .bg-white span, .bg-white h2, .bg-white div:last-child {' +
        'font-size: 18px !important;' +
        'font-weight: 800 !important;' +
        'margin-top: 2px !important;' +
        'line-height: 1.1 !important;' +
      '}' +

      /* Fix 3 buttons scale */
      '.gent-border-btn { width: 100% !important; padding: 12px !important; font-size: 13px !important; }' +

      /* Appointment/Table listings for mobile screens with scroll option */
      'table { display: block !important; width: 100% !important; overflow-x: auto !important; -webkit-overflow-scrolling: touch; }' +
      'thead { display: table-header-group !important; }' +
      'tr { display: table-row !important; }' +
      'th, td { display: table-cell !important; white-space: nowrap !important; padding: 8px 6px !important; font-size: 11px !important; }' +
      '.bg-green-600, .bg-blue-600, [class*="bg-"] { padding: 4px 8px !important; font-size: 10px !important; }' +

      /* Responsive overlays (Baki / WalkIn / MyBooking Modal View sheets) */
      '#voiceMod, #walkInMod, #bakiMod { padding: 0 !important; align-items: flex-end !important; }' +
      '#voiceMod > div, #walkInMod > div, #bakiMod > div {' +
        'width: 100% !important;' +
        'max-width: 100% !important;' +
        'border-radius: 20px 20px 0 0 !important;' +
        'border: none !important;' +
        'max-height: 94vh !important;' +
      '}' +

      /* Grid elements scaling inside modal views */
      '#vSlotGrid, #wSlots { grid-template-columns: repeat(3, 1fr) !important; max-height: 120px !important; }' +
      '#wSvcs { grid-template-columns: 1fr 1fr !important; }' +
      '.vSvcCard { padding: 8px !important; }' +
      '.vSvcCard img { width: 44px !important; height: 44px !important; }' +
    '}';
  document.head.appendChild(st);
})();
