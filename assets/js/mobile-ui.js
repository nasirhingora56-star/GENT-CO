(function () {
  if (document.getElementById('gentMobileUiStyle')) return;

  // 1. Mobile viewport zoom lock & clean scaling ensure karna
  var vp = document.querySelector('meta[name="viewport"]');
  if (!vp) {
    vp = document.createElement('meta');
    vp.name = 'viewport';
    document.head.appendChild(vp);
  }
  vp.content = 'width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover';

  // 2. Mobile-first responsive CSS inject karna
  var st = document.createElement('style');
  st.id = 'gentMobileUiStyle';
  st.textContent =
    'html, body { max-width: 100vw !important; overflow-x: hidden !important; -webkit-tap-highlight-color: transparent; }' +
    '* { box-sizing: border-box; }' +
    'input, select, textarea { font-size: 16px !important; }' +
    'button, a { touch-action: manipulation; }' +

    '@media (max-width: 640px) {' +
      /* Top Voice & Owner Bars */
      '#voiceAssistBar { padding: 8px 8px !important; }' +
      '#voiceAssistBar button, #voiceAssistBar a { padding: 9px 12px !important; font-size: 13px !important; flex: 1 1 auto; justify-content: center; }' +
      '#soloOwnerBar { padding: 10px 10px !important; }' +
      '#soloOwnerBar button, #soloOwnerBar a { padding: 8px 10px !important; font-size: 11px !important; flex: 1 1 45%; text-align: center; }' +

      /* Hero Section & 3 Main Buttons */
      'h1 { font-size: 32px !important; line-height: 1.15 !important; }' +
      '.gent-border-btn { width: 100% !important; justify-content: center !important; text-align: center !important; padding: 14px 16px !important; font-size: 14px !important; }' +

      /* Modals: Mobile Bottom-Sheet App Style */
      '#voiceMod, #walkInMod, #bakiMod { padding: 0 !important; align-items: flex-end !important; }' +
      '#voiceMod > div, #walkInMod > div, #bakiMod > div { width: 100% !important; max-width: 100% !important; border-radius: 22px 22px 0 0 !important; border-left: none !important; border-right: none !important; border-bottom: none !important; max-height: 92vh !important; }' +

      /* Grids inside Modals */
      '#vSlotGrid { grid-template-columns: repeat(3, 1fr) !important; max-height: 150px !important; }' +
      '#wSlots { grid-template-columns: repeat(3, 1fr) !important; max-height: 120px !important; }' +
      '#wSvcs { grid-template-columns: 1fr 1fr !important; }' +
      '.vSvcCard { padding: 11px 6px !important; }' +
      '.vSvcCard img { width: 58px !important; height: 58px !important; }' +

      /* Admin Dashboard Cards & Tables */
      'table { display: block !important; width: 100% !important; overflow-x: auto !important; -webkit-overflow-scrolling: touch; }' +
      'th, td { white-space: nowrap !important; padding: 10px 8px !important; font-size: 12px !important; }' +
    '}';
  document.head.appendChild(st);
})();

