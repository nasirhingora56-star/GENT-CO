(function () {
  var vp = document.querySelector('meta[name="viewport"]');
  if (!vp) {
    vp = document.createElement('meta');
    vp.name = 'viewport';
    document.head.appendChild(vp);
  }
  vp.content = 'width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover';

  if (!document.getElementById('gentMobileUiStyle')) {
    var st = document.createElement('style');
    st.id = 'gentMobileUiStyle';
    st.textContent =
      'html, body { max-width: 100vw !important; overflow-x: hidden !important; }' +
      '* { box-sizing: border-box; }' +
      'input, select, textarea { font-size: 16px !important; }' +
      '@media (max-width: 640px) {' +
        '#soloOwnerBar { position: sticky !important; top: 0 !important; z-index: 99999 !important; padding: 8px 10px !important; }' +
        '#soloOwnerBar button, #soloOwnerBar a { padding: 7px 9px !important; font-size: 11px !important; flex: 1 1 46% !important; text-align: center !important; }' +
        '.gent-mobile-2col { display: grid !important; grid-template-columns: repeat(2, 1fr) !important; gap: 8px !important; }' +
        '.gent-mobile-card { padding: 10px 10px !important; min-height: auto !important; border-radius: 10px !important; }' +
        '.gent-mobile-card * { margin-top: 2px !important; margin-bottom: 2px !important; }' +
        '#voiceMod, #walkInMod, #bakiMod { padding: 0 !important; align-items: flex-end !important; }' +
        '#voiceMod > div, #walkInMod > div, #bakiMod > div { width: 100% !important; max-width: 100% !important; border-radius: 20px 20px 0 0 !important; max-height: 93vh !important; }' +
        'table { display: block !important; width: 100% !important; overflow-x: auto !important; -webkit-overflow-scrolling: touch; }' +
        'th, td { white-space: nowrap !important; padding: 8px 6px !important; font-size: 12px !important; }' +
      '}';
    document.head.appendChild(st);
  }

  function fixAdminCardsOnMobile() {
    if (window.innerWidth > 640) return;

    // 1. TODAY'S APPOINTMENTS / REVENUE wale cards ke parent ko 2x2 grid banana
    document.querySelectorAll('div, section').forEach(function (box) {
      if (box.children.length >= 4 && box.children.length <= 8) {
        var txt = (box.textContent || '').toUpperCase();
        if (txt.indexOf("TODAY'S REVENUE") !== -1 && txt.indexOf('MONTHLY REVENUE') !== -1) {
          box.classList.add('gent-mobile-2col');
          Array.from(box.children).forEach(function (card) {
            card.classList.add('gent-mobile-card');
            card.querySelectorAll('div, p, span, h2, h3').forEach(function (el) {
              if (el.children.length === 0) {
                var t = (el.textContent || '').trim();
                if (t.indexOf('₹') !== -1 || /^\d+$/.test(t)) {
                  el.style.setProperty('font-size', '20px', 'important');
                  el.style.setProperty('font-weight', '800', 'important');
                } else if (t.length > 2) {
                  el.style.setProperty('font-size', '10px', 'important');
                }
              }
            });
          });
        }
      }
    });
  }

  fixAdminCardsOnMobile();
  setTimeout(fixAdminCardsOnMobile, 500);
  setTimeout(fixAdminCardsOnMobile, 1500);
  window.addEventListener('resize', fixAdminCardsOnMobile);
})();
