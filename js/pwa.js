/* Chỉ có ở web riêng: chạy khi mất mạng, cài vào máy, báo bản mới, nhắc giữ bể trên iPhone. */
(function (root) {
  'use strict';
  const G = root.G, UI = G.UI, SV = G.Save, A = UI.A, ic = UI.ic, doc = root.document, nav = root.navigator, L = root.location, UA = nav.userAgent, W = (G.Web = {});
  const home = () => L.pathname + L.search, DAY = 864e5;
  W.ios = /iPhone|iPad|iPod/.test(UA) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  W.app = nav.standalone === true || root.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  W.inapp = !W.app && /FBAN|FBAV|FB_IAB|Instagram|Zalo|TikTok|musical_ly|Bytedance|Line\/|MicroMessenger/i.test(UA);
  const BR = W.ios ? 'Safari' : 'Chrome';
  /* iPhone lấy tên và biểu tượng từ các thẻ apple trong trang và giữ nguyên đường dẫn đang mở, nhờ vậy bể đi theo được. Máy khác thì dùng manifest. */
  if (!W.ios) { const l = doc.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; doc.head.append(l); }

  /* ---------- chạy khi mất mạng, cập nhật ---------- */
  const sw = nav.serviceWorker;
  if (sw && (L.protocol === 'https:' || /^(localhost|127\.)/.test(L.hostname))) {
    let up = Date.now(); const ready = w => { if (sw.controller) { W.next = w; UI.S && UI.refresh(); } };
    root.addEventListener('load', async () => {
      try {
        const r = await sw.register('sw.js'); if (r.waiting) ready(r.waiting);
        r.addEventListener('updatefound', () => { const w = r.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') ready(w); }); });
        doc.addEventListener('visibilitychange', () => { if (!doc.hidden && Date.now() - up > 36e5) { up = Date.now(); r.update().catch(() => {}); } });
      } catch (e) { console.error(e); }
    });
    sw.addEventListener('controllerchange', () => { if (W.go) L.reload(); });
  }
  A.upd = () => { if (!W.next) return; W.go = true; SV.now(); W.next.postMessage('doi'); };

  /* ---------- cài vào máy ---------- */
  root.addEventListener('beforeinstallprompt', e => { e.preventDefault(); W.ask = e; UI.S && UI.paint(); });
  root.addEventListener('appinstalled', () => { W.ask = null; UI.S && UI.paint(); });
  A.inst = async () => { const e = W.ask; if (!e) return; W.ask = null; try { await e.prompt(); await e.userChoice; } catch (x) {} UI.paint(); };
  /* iPhone: phần nhớ của Safari và của biểu tượng ngoài màn hình tách rời nhau, nên bể được gói vào đường dẫn trong lúc thẻ này mở */
  A.home = async () => {
    UI.close(); UI.closePop(); try { const c = await SV.code(); if (c.length < 60000) root.history.replaceState(null, '', home() + SV.link(c)); } catch (e) {}
    G.Main.card(`<h2 id="cth">Thêm vào Màn hình chính</h2><p>Bể được giữ lâu dài và game chạy toàn màn hình. Mở bằng Safari thì máy có thể xóa bể nếu 7 ngày bạn không vào.</p><ul><li>${ic('share')}<span>Bấm nút Chia sẻ của Safari, hoặc dấu ba chấm nếu không thấy nút đó.</span></li><li>${ic('add')}<span>Chọn “Thêm vào MH chính”, rồi bấm Thêm.</span></li><li>${ic('shrimp')}<span>Mở game bằng biểu tượng con tép, bể này sẽ đi theo.</span></li></ul><p class="sub">Nếu bên đó là bể mới tinh: chép mã ở đây, rồi bấm “Tôi có bể đã lưu” bên đó.</p><div class="btns"><button class="btn" data-a="code">Chép mã bể</button><button class="btn pri" data-a="homex">Xong</button></div>`);
  };
  A.homex = () => { root.history.replaceState(null, '', home()); A.webx('ios'); A.cardx(); };

  /* ---------- lời nhắc ở đáy màn hình ---------- */
  const off = {}, quiet = (k, ms) => { if (off[k] === undefined) off[k] = +SV.get('nhac-' + k) || 0; return Date.now() - off[k] < ms; };
  W.hint = S => {
    if (W.next && !quiet('new', 36e5)) return { k: 'new', i: 'info', t: 'Trò chơi có bản mới', s: 'Bể của bạn giữ nguyên.', lb: 'Cập nhật', a: 'upd' };
    if (W.app) return null;
    if (W.inapp) return quiet('in', 7 * DAY) ? null : { k: 'in', i: 'warn', t: 'Mở bằng ' + BR + ' để giữ bể', s: 'Xem trong ứng dụng khác thì bể dễ bị xóa.', lb: 'Chép link', a: 'link' };
    return W.ios && S.t > 2 && !quiet('ios', 3 * DAY) ? { k: 'ios', i: 'add', t: 'Thêm game vào Màn hình chính', s: 'Để Safari không tự xóa bể của bạn.', lb: 'Cách làm', a: 'home' } : null;
  };
  A.webx = k => { off[k] = Date.now(); SV.set('nhac-' + k, off[k]); UI.dock(); };

  /* ---------- mục trong Cài đặt ---------- */
  W.panel = () => (W.next ? '<button class="btn pri wide" style="margin-top:10px" data-a="upd">Cập nhật bản mới</button>' : '') + (W.app ? '' : W.inapp ? `<p class="warn" style="margin-top:8px">Bạn đang xem trong ứng dụng khác. Mở bằng ${BR} để bể không bị xóa.</p><button class="btn wide" style="margin-top:8px" data-a="link">Chép đường dẫn</button>` : W.ios ? '<button class="btn wide" style="margin-top:10px" data-a="home">Thêm vào Màn hình chính</button>' : W.ask ? '<button class="btn wide" style="margin-top:10px" data-a="inst">Cài game vào máy</button>' : '');
  const url = () => L.origin + L.pathname;
  A.link = async () => { try { await nav.clipboard.writeText(url()); UI.toast('Đã chép đường dẫn trò chơi.', 'check'); } catch (e) { UI.toast(url(), '', 9000); } };
  A.share = async () => { if (nav.share) try { await nav.share({ title: 'Nuôi bể tép', text: 'Nuôi bể tép 3D ngay trên web', url: url() }); return; } catch (e) { if (e.name === 'AbortError') return; } A.link(); };
})(typeof window !== 'undefined' ? window : globalThis);
