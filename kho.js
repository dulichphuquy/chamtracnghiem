  // ================= KHO DỮ LIỆU =================
  // MỌI đọc/ghi bộ nhớ trên máy (localStorage + IndexedDB 'omr_img') đều đi qua khối này (chuẩn cắm Lớp Vui).
  // Tên khoá giữ nguyên omr_*; KHO.set ném lỗi khi bộ nhớ đầy để nơi gọi báo cho thầy cô.
  const KHO = (() => {
    const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    let khoa = false; // khoá ghi trong lúc nhận dữ liệu chuyển nhà: app đang chạy không được ghi đè lên dữ liệu vừa nhận
    const set = (k, v) => { if (!khoa) localStorage.setItem(k, v); };
    const del = k => { try { localStorage.removeItem(k); } catch (e) { } };
    const keys = () => { try { return Object.keys(localStorage); } catch (e) { return []; } };
    // IndexedDB lưu ảnh (img), các đợt (hist), khoá đồng bộ (kv)
    let db = null;
    const dbReady = new Promise(res => {
      try {
        const rq = indexedDB.open('omr_img', 3);
        rq.onupgradeneeded = () => { const d = rq.result; ['img', 'hist', 'kv'].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); }); };
        rq.onsuccess = () => { db = rq.result; res(); };
        rq.onerror = () => res();
      } catch (e) { res(); }
    });
    function idbPut(k, v) { return dbReady.then(() => new Promise(r => { if (!db) return r(); const tx = db.transaction('img', 'readwrite'); tx.objectStore('img').put(v, k); tx.oncomplete = r; tx.onerror = r; })); }
    function idbGet(k) { return dbReady.then(() => new Promise(r => { if (!db) return r(null); const q = db.transaction('img').objectStore('img').get(k); q.onsuccess = () => r(q.result); q.onerror = () => r(null); })); }
    // lịch sử các đợt (IndexedDB 'hist'), xoá ảnh theo danh sách
    function idb(store, mode, fn) { return dbReady.then(() => new Promise(r => { if (!db) return r(null); let out = null; try { const tx = db.transaction(store, mode), q = fn(tx.objectStore(store)); if (q) q.onsuccess = () => out = q.result; tx.oncomplete = () => r(out); tx.onerror = tx.onabort = () => r(null); } catch (e) { r(null); } })); }
    function imgSizes() { return dbReady.then(() => new Promise(r => { const m = new Map(); if (!db) return r(m); try { const q = db.transaction('img').objectStore('img').openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return r(m); m.set(c.key, (c.value && c.value.size) || 0); c.continue(); }; q.onerror = () => r(m); } catch (e) { r(m); } })); }
    function idbClear() { return dbReady.then(() => new Promise(r => { if (!db) return r(); const tx = db.transaction('img', 'readwrite'); tx.objectStore('img').clear(); tx.oncomplete = r; })); }
    // ---- chuyển nhà dữ liệu: đọc hết / ghi hết một kho ----
    const STORES = ['hist', 'img', 'kv'];
    function dump(store) { return dbReady.then(() => new Promise(r => { const out = []; if (!db) return r(out); try { const q = db.transaction(store).objectStore(store).openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return r(out); out.push([c.key, c.value]); c.continue(); }; q.onerror = () => r(out); } catch (e) { r(out); } })); }
    function putAll(store, pairs) { return dbReady.then(() => new Promise((ok, no) => { if (!db) return no(new Error('no-db')); const tx = db.transaction(store, 'readwrite'), st = tx.objectStore(store); pairs.forEach(([k, v]) => st.put(v, k)); tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error || new Error('idb')); })); }
    function clearStore(store) { return dbReady.then(() => new Promise(r => { if (!db) return r(); const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).clear(); tx.oncomplete = r; tx.onerror = r; })); }
    const lsChuyen = k => !/^(inst_|fake_user$)/.test(k); // khoá cài đặt riêng từng địa chỉ thì không chuyển
    const lsAll = () => { const o = {}; keys().filter(lsChuyen).forEach(k => o[k] = get(k)); return o; };
    function lsNhap(o) { keys().filter(k => /^omr_/.test(k)).forEach(del); for (const k in o) localStorage.setItem(k, o[k]); }
    return { get, set, del, keys, dbReady, idbPut, idbGet, idb, imgSizes, idbClear, STORES, dump, putAll, clearStore, lsAll, lsNhap, khoa: b => { khoa = !!b; } };
  })();
