(function () {
  var uploadedPhotoData = '';

  function getServiceKeys(name) {
    var n = String(name || '').toLowerCase();
    if ((n.indexOf('hair') !== -1 || n.indexOf('હેરકટ') !== -1) && (n.indexOf('beard') !== -1 || n.indexOf('દાઢી') !== -1)) return ['combo', 'haircut'];
    if (n.indexOf('colour') !== -1 || n.indexOf('color') !== -1 || n.indexOf('કલર') !== -1) return ['colour', 'color'];
    if (n.indexOf('hair') !== -1 || n.indexOf('હેરકટ') !== -1) return ['haircut', 'hair'];
    if (n.indexOf('beard') !== -1 || n.indexOf('bread') !== -1 || n.indexOf('trim') !== -1 || n.indexOf('દાઢી') !== -1) return ['beard', 'trim'];
    if (n.indexOf('facial') !== -1 || n.indexOf('clean') !== -1 || n.indexOf('ફેશિયલ') !== -1) return ['facial', 'face'];
    return ['haircut'];
  }

  function tryLoadServiceImg(keys, iconEl, card) {
    var folders = ['assets/', 'assets/img/', ''];
    var exts = ['.jpg', '.jpeg', '.png', '.webp', '.JPG', '.JPEG', '.PNG'];
    var candidates = [];
    keys.forEach(function (k) {
      folders.forEach(function (f) {
        exts.forEach(function (e) {
          candidates.push(f + k + e);
        });
      });
    });

    var idx = 0;
    function next() {
      if (idx >= candidates.length) return;
      var src = candidates[idx++];
      var img = new Image();
      img.onload = function () {
        iconEl.innerHTML = '<img src="' + src + '" alt="" style="width:74px;height:74px;object-fit:cover;border-radius:12px;border:2px solid #C5A059;display:inline-block;" />';
        card.setAttribute('data-photo-done', '1');
      };
      img.onerror = next;
      img.src = src;
    }
    next();
  }

  function compressImage(file, cb) {
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var canvas = document.createElement('canvas');
        var maxW = 340;
        var scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        cb(canvas.toDataURL('image/jpeg', 0.65));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function upgradeCardsWithPhotos() {
    document.querySelectorAll('.vSvcCard').forEach(function (card) {
      if (card.getAttribute('data-photo-done') === '1' || card.getAttribute('data-photo-trying') === '1') return;
      var titleEl = card.querySelector('div:nth-child(2)');
      var iconEl = card.querySelector('div:first-child');
      if (!titleEl || !iconEl) return;
      card.setAttribute('data-photo-trying', '1');
      tryLoadServiceImg(getServiceKeys(titleEl.textContent), iconEl, card);
    });

    var step3 = document.getElementById('vStep3');
    var vName = document.getElementById('vName');
    if (step3 && vName && !document.getElementById('vPhotoWrap')) {
      var wrap = document.createElement('div');
      wrap.id = 'vPhotoWrap';
      wrap.style.cssText = 'margin-bottom:10px;text-align:center;';
      wrap.innerHTML =
        '<label for="vPhotoInp" style="display:block;background:#FFF;border:2px dashed #8C6D3F;border-radius:12px;padding:10px;cursor:pointer;font-size:14px;font-weight:900;color:#1F130C;">' +
          '📸 હેરસ્ટાઇલનો ફોટો મોકલો (Optional)' +
        '</label>' +
        '<input id="vPhotoInp" type="file" accept="image/*" style="display:none;" />' +
        '<div id="vPhotoPrev" style="margin-top:8px;display:none;"></div>';
      vName.parentNode.insertBefore(wrap, vName.nextSibling);

      document.getElementById('vPhotoInp').onchange = function (ev) {
        var f = ev.target.files && ev.target.files[0];
        if (!f) return;
        var prev = document.getElementById('vPhotoPrev');
        prev.style.display = 'block';
        prev.innerHTML = '<span style="font-size:12px;font-weight:800;color:#5C4535;">⏳ ફોટો તૈયાર થઈ રહ્યો છે...</span>';
        compressImage(f, function (b64) {
          uploadedPhotoData = b64;
          prev.innerHTML =
            '<img src="' + b64 + '" style="width:90px;height:90px;object-fit:cover;border-radius:10px;border:2px solid #10B981;" />' +
            '<div style="font-size:12px;font-weight:800;color:#065F46;margin-top:4px;">✅ ફોટો જોડાઈ ગયો!</div>';
        });
      };
    }

    var confirmBtn = document.getElementById('vConfirmBtn');
    if (confirmBtn && !confirmBtn.getAttribute('data-photo-hook')) {
      confirmBtn.setAttribute('data-photo-hook', '1');
      confirmBtn.addEventListener('click', function () {
        var phEl = document.getElementById('vPhone');
        var ph = phEl ? phEl.value.replace(/\D/g, '') : '';
        if (uploadedPhotoData && ph.length === 10 && window.supabaseClient) {
          var snap = uploadedPhotoData;
          setTimeout(async function () {
            var r = await window.supabaseClient
              .from('appointments')
              .select('id')
              .eq('customer_phone', ph)
              .order('created_at', { ascending: false })
              .limit(1);
            if (r.data && r.data.length) {
              await window.supabaseClient
                .from('appointments')
                .update({ notes: 'STYLE_PHOTO:' + snap })
                .eq('id', r.data[0].id);
              uploadedPhotoData = '';
            }
          }, 1500);
        }
      });
    }
  }

  async function showCustomerPhotosInAdmin() {
    if (window.location.pathname.indexOf('admin') === -1 || !window.supabaseClient) return;
    if (document.getElementById('adminStylePhotoBar')) return;
    var r = await window.supabaseClient
      .from('appointments')
      .select('id,customer_name,service_name,start_time,notes')
      .like('notes', 'STYLE_PHOTO:%')
      .order('created_at', { ascending: false })
      .limit(10);
    if (!r.data || !r.data.length) return;

    var host = document.getElementById('soloOwnerBar') || document.body;
    var strip = document.createElement('div');
    strip.id = 'adminStylePhotoBar';
    strip.style.cssText = 'background:#2B1B12;border-bottom:1px solid #C5A059;padding:8px 14px;color:#F7F3EB;font-size:12px;display:flex;gap:10px;align-items:center;overflow-x:auto;';
    strip.innerHTML = '<strong style="color:#C5A059;white-space:nowrap;">📸 Style Photos:</strong>' + r.data.map(function (a) {
      var imgSrc = String(a.notes || '').replace('STYLE_PHOTO:', '');
      return '<button type="button" data-img="' + imgSrc + '" data-nm="' + (a.customer_name || 'Guest') + ' (' + (a.service_name || '') + ')" class="admPhotoChip" style="background:#1F130C;color:#E8CFA0;border:1px solid #C5A059;padding:5px 10px;border-radius:8px;cursor:pointer;white-space:nowrap;font-weight:800;">🖼️ ' + (a.customer_name || 'Guest') + '</button>';
    }).join('');
    host.parentNode.insertBefore(strip, host.nextSibling);

    document.querySelectorAll('.admPhotoChip').forEach(function (b) {
      b.onclick = function () {
        var pop = document.createElement('div');
        pop.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,0.88);display:flex;align-items:center;justify-content:center;padding:16px;';
        pop.innerHTML = '<div style="background:#1F130C;border:2px solid #C5A059;border-radius:16px;padding:16px;text-align:center;color:#FFF;"><div style="font-weight:900;color:#C5A059;margin-bottom:10px;">' + b.getAttribute('data-nm') + '</div><img src="' + b.getAttribute('data-img') + '" style="max-width:85vw;max-height:65vh;border-radius:12px;" /><br><button onclick="this.closest(\'div\').parentNode.remove()" style="margin-top:12px;background:#C5A059;color:#1A110B;border:none;padding:9px 22px;border-radius:8px;font-weight:900;cursor:pointer;">CLOSE</button></div>';
        document.body.appendChild(pop);
      };
    });
  }

  // Service Catalog mein har service ke saamne 1-Tap Edit aur Working Delete button
  setInterval(function () {
    if (window.location.pathname.indexOf('admin') === -1 || !window.supabaseClient) return;
    document.querySelectorAll('button').forEach(function (delBtn) {
      if ((delBtn.textContent || '').trim() !== 'Delete') return;
      var row = delBtn.closest('tr') || delBtn.parentElement;
      if (!row || row.querySelector('.gentSvcEditBtn')) return;

      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'gentSvcEditBtn';
      editBtn.textContent = '✏️ Edit';
      editBtn.style.cssText = 'background:#C5A059;color:#1A110B;border:none;padding:6px 10px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;margin-right:6px;margin-bottom:4px;';
      delBtn.parentNode.insertBefore(editBtn, delBtn);

      async function findServiceForRow() {
        var r = await window.supabaseClient.from('services').select('*');
        if (!r.data) return null;
        var rowTxt = (row.textContent || '').toLowerCase();
        return r.data.find(function (s) {
          return rowTxt.indexOf(String(s.name || '').toLowerCase()) !== -1;
        }) || null;
      }

      // 1-Tap Working Delete Hook
      delBtn.onclick = async function (e) {
        e.preventDefault();
        e.stopPropagation();
        var svc = await findServiceForRow();
        if (!svc) return;
        if (!confirm('Kya aap "' + svc.name + '" ko delete karna chahte hain?')) return;

        delBtn.textContent = '...';
        var res = await window.supabaseClient.from('services').delete().eq('id', svc.id);
        if (res.error) {
          // Agar purani bookings judi hone se delete block ho, to hide/deactivate kar do
          var keys = Object.keys(svc);
          if (keys.indexOf('is_active') !== -1) {
            await window.supabaseClient.from('services').update({ is_active: false }).eq('id', svc.id);
            window.location.reload();
          } else {
            alert('Delete Error: ' + res.error.message);
            delBtn.textContent = 'Delete';
          }
        } else {
          window.location.reload();
        }
      };

      // 1-Tap Working Edit Hook
      editBtn.onclick = async function (e) {
        e.preventDefault();
        e.stopPropagation();
        var svc = await findServiceForRow();
        if (!svc) return;

        var keys = Object.keys(svc);
        var durKey = keys.find(function (k) {
          return k !== 'id' && k !== 'price' && k !== 'created_at' && k !== 'updated_at' && typeof svc[k] === 'number';
        }) || null;

        var oldPop = document.getElementById('svcEditPop');
        if (oldPop) oldPop.remove();

        var pop = document.createElement('div');
        pop.id = 'svcEditPop';
        pop.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,0.82);display:flex;align-items:center;justify-content:center;padding:16px;';
        pop.innerHTML =
          '<div style="background:#1F130C;border:2px solid #C5A059;border-radius:16px;padding:18px;width:100%;max-width:380px;color:#F7F3EB;font-family:sans-serif;">' +
            '<div style="font-size:16px;font-weight:900;color:#C5A059;margin-bottom:12px;">✏️ Edit Service • સર્વિસ બદલો</div>' +
            '<label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Service Name</label>' +
            '<input id="edSvcName" value="' + String(svc.name || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:10px;" />' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">' +
              '<div><label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Price (₹)</label>' +
              '<input id="edSvcPrice" type="number" value="' + (svc.price || 0) + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /></div>' +
              '<div><label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Duration (Mins)</label>' +
              '<input id="edSvcDur" type="number" value="' + (durKey ? (svc[durKey] || 30) : 30) + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /></div>' +
            '</div>' +
            '<label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Description</label>' +
            '<input id="edSvcDesc" value="' + String(svc.description || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:14px;" />' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" id="edSvcSave" style="flex:1;background:#10B981;color:#052E16;border:none;padding:11px;border-radius:8px;font-weight:900;cursor:pointer;">✅ SAVE</button>' +
              '<button type="button" onclick="document.getElementById(\'svcEditPop\').remove()" style="background:#3E2C1E;color:#FFF;border:none;padding:11px 16px;border-radius:8px;font-weight:800;cursor:pointer;">Cancel</button>' +
            '</div>' +
          '</div>';
        document.body.appendChild(pop);

        document.getElementById('edSvcSave').onclick = async function () {
          var nm = document.getElementById('edSvcName').value.trim();
          var pr = Number(document.getElementById('edSvcPrice').value) || 0;
          var du = Number(document.getElementById('edSvcDur').value) || 15;
  // Service Catalog mein har service ke saamne 1-Tap Edit aur Working Delete button
  setInterval(function () {
    if (window.location.pathname.indexOf('admin') === -1 || !window.supabaseClient) return;
    document.querySelectorAll('button').forEach(function (delBtn) {
      if ((delBtn.textContent || '').trim() !== 'Delete') return;
      var row = delBtn.closest('tr') || delBtn.parentElement;
      if (!row || row.querySelector('.gentSvcEditBtn')) return;

      // Purane Delete button ko hide karke apna 100% working Delete button lagana
      delBtn.style.display = 'none';

      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'gentSvcEditBtn';
      editBtn.textContent = '✏️ Edit';
      editBtn.style.cssText = 'background:#C5A059;color:#1A110B;border:none;padding:6px 10px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;margin-right:6px;margin-bottom:4px;';

      var newDelBtn = document.createElement('button');
      newDelBtn.type = 'button';
      newDelBtn.className = 'gentSvcDelBtn';
      newDelBtn.textContent = '🗑️ Delete';
      newDelBtn.style.cssText = 'background:#DC2626;color:#FFF;border:none;padding:6px 10px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;margin-bottom:4px;';

      delBtn.parentNode.insertBefore(editBtn, delBtn);
      delBtn.parentNode.insertBefore(newDelBtn, delBtn);

      async function findServiceForRow() {
        var r = await window.supabaseClient.from('services').select('*');
        if (!r.data) return null;
        var rowTxt = (row.textContent || '').toLowerCase();
        return r.data.find(function (s) {
          return rowTxt.indexOf(String(s.name || '').toLowerCase()) !== -1;
        }) || null;
      }

      newDelBtn.onclick = async function () {
        var svc = await findServiceForRow();
        if (!svc) {
          alert('Service nahi mili, page refresh karein.');
          return;
        }
        if (!confirm('Kya aap "' + svc.name + '" ko delete karna chahte hain?')) return;

        newDelBtn.textContent = '...';
        var res = await window.supabaseClient.from('services').delete().eq('id', svc.id);
        if (res.error) {
          alert('Delete Error: ' + res.error.message);
          newDelBtn.textContent = '🗑️ Delete';
        } else {
          row.remove();
        }
      };

      editBtn.onclick = async function () {
        var svc = await findServiceForRow();
        if (!svc) return;

        var keys = Object.keys(svc);
        var durKey = keys.find(function (k) {
          return k !== 'id' && k !== 'price' && k !== 'created_at' && k !== 'updated_at' && typeof svc[k] === 'number';
        }) || null;

        var oldPop = document.getElementById('svcEditPop');
        if (oldPop) oldPop.remove();

        var pop = document.createElement('div');
        pop.id = 'svcEditPop';
        pop.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,0.82);display:flex;align-items:center;justify-content:center;padding:16px;';
        pop.innerHTML =
          '<div style="background:#1F130C;border:2px solid #C5A059;border-radius:16px;padding:18px;width:100%;max-width:380px;color:#F7F3EB;font-family:sans-serif;">' +
            '<div style="font-size:16px;font-weight:900;color:#C5A059;margin-bottom:12px;">✏️ Edit Service • સર્વિસ બદલો</div>' +
            '<label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Service Name</label>' +
            '<input id="edSvcName" value="' + String(svc.name || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:10px;" />' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">' +
              '<div><label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Price (₹)</label>' +
              '<input id="edSvcPrice" type="number" value="' + (svc.price || 0) + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /></div>' +
              '<div><label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Duration (Mins)</label>' +
              '<input id="edSvcDur" type="number" value="' + (durKey ? (svc[durKey] || 30) : 30) + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /></div>' +
            '</div>' +
            '<label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Description</label>' +
            '<input id="edSvcDesc" value="' + String(svc.description || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:14px;" />' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" id="edSvcSave" style="flex:1;background:#10B981;color:#052E16;border:none;padding:11px;border-radius:8px;font-weight:900;cursor:pointer;">✅ SAVE</button>' +
              '<button type="button" onclick="document.getElementById(\'svcEditPop\').remove()" style="background:#3E2C1E;color:#FFF;border:none;padding:11px 16px;border-radius:8px;font-weight:800;cursor:pointer;">Cancel</button>' +
            '</div>' +
          '</div>';
        document.body.appendChild(pop);

        document.getElementById('edSvcSave').onclick = async function () {
          var nm = document.getElementById('edSvcName').value.trim();
          var pr = Number(document.getElementById('edSvcPrice').value) || 0;
          var du = Number(document.getElementById('edSvcDur').value) || 15;
          var ds = document.getElementById('edSvcDesc').value.trim();
          if (!nm) return;
          this.textContent = 'Saving...';

          var payload = { name: nm, price: pr };
          if (durKey) payload[durKey] = du;
          if (keys.indexOf('description') !== -1) payload.description = ds;

          var upd = await window.supabaseClient.from('services').update(payload).eq('id', svc.id);
          if (upd.error) {
            var safePayload = { name: nm, price: pr };
            if (keys.indexOf('description') !== -1) safePayload.description = ds;
            upd = await window.supabaseClient.from('services').update(safePayload).eq('id', svc.id);
          }
          if (upd.error) {
            alert('Error: ' + upd.error.message);
            this.textContent = '✅ SAVE';
          } else {
            pop.remove();
            window.location.reload();
          }
        };
      };
    });
  }, 600);

  setInterval(upgradeCardsWithPhotos, 450);
  setTimeout(showCustomerPhotosInAdmin, 1200);
})();
        
