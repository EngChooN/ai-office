// f2·f3 시안 공용 — 장면 파일(f2/*.js, f3/*.js) 앞에 이어 붙여 base.mjs inject로 넣는다 (shoot-f23.sh).
// 앱 2.0 변수(--text·--fill·--err-bg·--glass-*)와 실제 창 클래스(glass-panel + data-slot=dialog)를 그대로 쓴다.
var PH = innerWidth < 600;
document.documentElement.classList.toggle('mk-ph', PH);
(function () {
  var st = document.createElement('style');
  st.textContent = `
.island,.island-top{display:none!important}
.mk,.mk *{box-sizing:border-box;word-break:keep-all;overflow-wrap:anywhere}
.mk{color:var(--text);font-size:14px;line-height:1.5}
.mk-ov{position:fixed;inset:0;background:var(--overlay-bg);z-index:70}
.mk-dlg{position:fixed;z-index:71;left:50%;top:50%;transform:translate(-50%,-50%);width:min(var(--w,760px),calc(100vw - 32px));max-height:88vh;border-radius:var(--r-dialog,34px);overflow:hidden;display:flex;flex-direction:column}
.mk-ph .mk-dlg{left:0;right:0;top:auto;bottom:0;transform:none;width:100%;max-height:94dvh;border-radius:var(--r-card) var(--r-card) 0 0}
.mk-grab{display:none}
.mk-ph .mk-grab{display:block;height:20px;position:relative}
.mk-ph .mk-grab:before{content:'';position:absolute;top:8px;left:50%;width:36px;height:5px;margin-left:-18px;border-radius:3px;background:var(--grabber)}
.mk-hd{padding:24px 24px 0 24px;position:relative}
.mk-ph .mk-hd{padding:4px 16px 0}
.mk-x{position:absolute;right:18px;top:18px;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;color:var(--primary);background:var(--fill)}
.mk-ph .mk-x{top:0;right:14px}
.mk-h2{font-size:20px;line-height:28px;font-weight:600;margin:0;padding-right:48px}
.mk-sub{color:var(--text-2);font-size:13px;margin-top:2px}
.mk-body{padding:16px 24px;overflow:hidden;flex:1;min-height:0}
.mk-ph .mk-body{padding:12px 16px}
.mk-ft{padding:14px 24px 22px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:var(--panel-band,transparent)}
.mk-ph .mk-ft{padding:12px 16px 26px}
.mk-tabs{display:inline-flex;gap:4px;padding:4px;border-radius:999px;background:var(--fill)}
.mk-tab{padding:7px 16px;border-radius:999px;font-weight:600;font-size:14px;color:var(--text-2);white-space:nowrap}
.mk-tab.on{background:var(--surface);color:var(--text);box-shadow:0 1px 3px rgba(0,0,0,.12)}
[data-mode=dark] .mk-tab.on{background:#3A3E48}
.mk-ph .mk-tabs{display:flex}
.mk-ph .mk-chip{white-space:normal;border-radius:10px}
.mk-ph .mk-tab{flex:1;text-align:center;padding:7px 6px}
.mk-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:44px;padding:0 20px;border-radius:999px;font-weight:600;font-size:15px;white-space:nowrap;background:var(--dlg-btn2-bg,var(--fill));color:var(--primary)}
.mk-btn.p{background:var(--primary-fill);color:#fff}
.mk-btn.off{background:var(--fill);color:var(--text-3);opacity:.55}
.mk-btn.t{background:none;padding:0 8px}
.mk-btn.s{height:36px;padding:0 14px;font-size:14px}
.mk-btn.red{background:var(--danger-fill);color:#fff}
.mk-card{background:var(--fill);border-radius:var(--r-in,20px);padding:14px 16px}
.mk-sec{font-weight:600;font-size:14px;margin:16px 0 8px;color:var(--text)}
.mk-sec:first-child{margin-top:0}
.mk-muted{color:var(--text-2)}
.mk-s{font-size:13px}
.mk-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 10px;border-radius:999px;font-size:12.5px;font-weight:600;white-space:nowrap;max-width:100%;background:var(--fill);color:var(--text-2)}
.mk-chip.red{background:var(--err-bg);color:var(--err)}
.mk-chip.yel{background:var(--wait-bg);color:var(--wait)}
.mk-chip.ok{background:var(--ok-bg);color:var(--ok)}
.mk-chip.blue{background:var(--sel);color:var(--primary)}
.mk-risk{display:flex;gap:10px;align-items:flex-start;padding:11px 14px;border-radius:16px}
.mk-risk+.mk-risk{margin-top:6px}
.mk-risk.red{background:var(--err-bg)}
.mk-risk.yel{background:var(--wait-bg)}
.mk-risk.ok{background:var(--ok-bg)}
.mk-risk .tag{flex:none;font-size:12px;font-weight:700;padding:1px 8px;border-radius:999px;margin-top:1px;white-space:nowrap}
.mk-risk.red .tag{background:var(--err);color:var(--err-bg)}
.mk-risk.yel .tag{background:var(--wait);color:var(--wait-bg)}
.mk-risk.ok .tag{background:var(--ok);color:var(--ok-bg)}
.mk-risk .ic{flex:none;margin-top:1px}
.mk-risk.red .ic{color:var(--err)} .mk-risk.yel .ic{color:var(--wait)} .mk-risk.ok .ic{color:var(--ok)}
.mk-risk b{font-weight:600}
.mk-risk .d{font-size:12.5px;color:var(--text-2);margin-top:1px}
.mk-chk{display:flex;gap:10px;align-items:flex-start;font-size:14px}
.mk-box{flex:none;width:22px;height:22px;border-radius:7px;border:2px solid var(--input);margin-top:0}
.mk-box.on{background:var(--primary-fill);border-color:var(--primary-fill);display:grid;place-items:center;color:#fff}
.mk-seg{display:flex;gap:6px;flex-wrap:wrap}
.mk-seg span{padding:6px 14px;border-radius:999px;background:var(--fill);font-size:13.5px;font-weight:500;white-space:nowrap}
.mk-seg span.on{background:var(--sel);color:var(--primary);box-shadow:inset 0 0 0 1.5px var(--primary)}
.mk-logo{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;font-weight:800;font-size:18px;color:#fff}
[data-mode=dark] .mk-logo{box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.28)}
.mk-row{display:flex;gap:12px;align-items:center}
.mk-li{padding:12px 14px;border-radius:18px;display:flex;gap:12px;align-items:center}
.mk-li.sel{background:var(--sel)}
.mk-step{display:flex;gap:10px;align-items:flex-start;padding:9px 0}
.mk-step+.mk-step{border-top:1px solid var(--line)}
.mk-dot{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:12px;font-weight:800;margin-top:1px}
.mk-dot.ok{background:var(--ok);color:var(--ok-bg)} .mk-dot.bad{background:var(--err);color:var(--err-bg)} .mk-dot.wait{background:var(--fill);color:var(--text-3)} .mk-dot.run{border:2.5px solid var(--primary);border-right-color:transparent;background:none}
.mk-banner{border-radius:22px;padding:16px 18px;background:var(--err-bg)}
.mk-banner.yel{background:var(--wait-bg)}
.mk-banner .tt{font-weight:700;font-size:15.5px;color:var(--text)}
.mk-banner .lbl{font-size:12.5px;font-weight:700;color:var(--err)}
.mk-banner.yel .lbl{color:var(--wait)}
.mk-more{font-size:13px;color:var(--primary);font-weight:600;display:inline-flex;align-items:center;gap:2px}
.mk-av{flex:none;width:36px;height:36px;border-radius:50%;background:var(--fill) center 70%/auto 88% no-repeat;image-rendering:pixelated}
`;
  document.head.appendChild(st);
})();
var IC = {
  x: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  stop: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M7.9 2h8.2L22 7.9v8.2L16.1 22H7.9L2 16.1V7.9z"/><path d="M12 7v6M12 17h.01"/></svg>',
  warn: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
  ok: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  down: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
  link: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  zip: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M10 6h1M10 10h1M10 14h1"/></svg>',
  folder: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z"/></svg>',
  book: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/></svg>',
  plug: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/></svg>',
  tool: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/></svg>',
  plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
};
function h(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }
// 창(PC 가운데·폰 아래 긴 시트). 실제 앱 창 클래스(glass-panel + data-slot=dialog)를 써서 판 색·테두리가 앱과 같다
function dialog(o) {
  document.body.appendChild(h('<div class="mk-ov"></div>'));
  var d = h('<div class="mk mk-dlg glass-panel" data-slot="dialog"' + (PH ? ' data-tall' : '') + ' style="--w:' + (o.w || 760) + 'px"><div class="mk-grab"></div>' +
    '<div class="mk-hd"><h2 class="mk-h2">' + o.title + '</h2>' + (o.sub ? '<div class="mk-sub">' + o.sub + '</div>' : '') + '<div class="mk-x">' + IC.x + '</div>' + (o.head || '') + '</div>' +
    '<div class="mk-body">' + o.body + '</div>' + (o.foot ? '<div class="mk-ft">' + o.foot + '</div>' : '') + '</div>');
  document.body.appendChild(d);
  return d;
}
function risk(kind, title, detail) {
  var tag = { red: '위험', yel: '주의', ok: '괜찮아요' }[kind];
  var ic = { red: IC.stop, yel: IC.warn, ok: IC.ok }[kind];
  return '<div class="mk-risk ' + kind + '"><span class="ic">' + ic + '</span><div style="flex:1;min-width:0"><span class="tag">' + tag + '</span> <b>' + title + '</b>' + (detail ? '<div class="d">' + detail + '</div>' : '') + '</div></div>';
}
function step(kind, title, detail, btn) {
  var s = { ok: IC.check, bad: '✕', wait: '', run: '' }[kind];
  return '<div class="mk-step"><span class="mk-dot ' + kind + '">' + s + '</span><div style="flex:1;min-width:0"><div style="font-weight:600">' + title + '</div>' + (detail ? '<div class="mk-s mk-muted">' + detail + '</div>' : '') + '</div>' + (btn || '') + '</div>';
}
function avatarSrc(name) {
  // 앱 그림엔 alt가 없어 그 그림이 든 줄(버튼)의 글에 이름이 있는 것을 고른다
  var im = [...document.querySelectorAll('img')].find(function (i) { var r = i.closest('button,li,[role=listitem]'); return (i.alt || '').indexOf(name) >= 0 || (r && r.textContent.indexOf(name) >= 0); });
  return im ? im.src : '';
}
function av(name, size) {
  var s = avatarSrc(name);
  return '<span class="mk-av" style="' + (size ? 'width:' + size + 'px;height:' + size + 'px;' : '') + (s ? 'background-image:url(' + s + ')' : '') + '"></span>';
}
// B안(매뉴얼실 안 '능력' 칸)용 — PC는 매뉴얼실 머리 아래를 왼쪽 목록 + 오른쪽 자세히로 바꾸고, 폰은 밀려 들어온 전체 화면
(function () {
  var st = document.createElement('style');
  st.textContent = `
.mk-pane{background:var(--surface);border-radius:var(--r-card);padding:20px;min-height:0;overflow:hidden;box-shadow:var(--shadow-card)}
.mk-grp{display:flex;justify-content:space-between;align-items:baseline;font-weight:700;font-size:15px;padding:14px 6px 6px}
.mk-grp small{font-weight:400;font-size:12.5px;color:var(--text-2)}
.mk-tog{flex:none;width:51px;height:31px;border-radius:999px;background:var(--switch-off);position:relative}
.mk-tog.on{background:#34C759}
.mk-tog:after{content:'';position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.2)}
.mk-tog.on:after{left:22px}
.mk-full{position:fixed;inset:0;z-index:71;background:var(--page);background-image:var(--page-glow);display:flex;flex-direction:column}
.mk-full .top{display:flex;align-items:center;gap:10px;padding:54px 14px 8px}
.mk-circ{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--surface);box-shadow:var(--glass-edge);color:var(--text)}
.mk-full .scr{flex:1;min-height:0;overflow:hidden;padding:4px 16px}
.mk-full .bar{padding:12px 16px 28px;background:var(--surface);border-radius:28px 28px 0 0;box-shadow:0 -6px 20px rgba(0,0,0,.08)}
`;
  document.head.appendChild(st);
})();
function manualsPage(left, right) {
  var h1 = [...document.querySelectorAll('h1')].find(function (e) { return e.textContent.indexOf('매뉴얼실') >= 0; });
  var header = h1.closest('header');
  var cont = header.parentElement;
  [...cont.children].forEach(function (c) { if (c !== header) c.style.display = 'none'; });
  var sub = header.querySelector('p') || h1.nextElementSibling;
  if (sub) sub.textContent = '매뉴얼·지식 › 능력 · 직원이 쓰는 업무 방법과 연결한 서비스';
  var nb = [...header.querySelectorAll('button')].find(function (b) { return b.textContent.indexOf('새 매뉴얼') >= 0; });
  if (nb) { var sv = nb.querySelector('svg'); nb.textContent = ''; if (sv) nb.appendChild(sv); nb.appendChild(document.createTextNode('능력 추가')); }
  cont.style.display = 'flex'; cont.style.flexDirection = 'column';
  cont.appendChild(h('<div class="mk" style="display:grid;grid-template-columns:400px minmax(0,1fr);gap:24px;padding:8px 24px 24px 24px;flex:1;min-height:0">' +
    '<div class="mk-pane" style="padding:16px 14px">' + left + '</div><div class="mk-pane" style="padding:24px 28px">' + right + '</div></div>'));
}
function fullPage(title, sub, body, bar) {
  document.body.appendChild(h('<div class="mk mk-full"><div class="top"><span class="mk-circ">' + IC.back + '</span><div style="min-width:0"><div style="font-weight:700;font-size:19px">' + title + '</div>' + (sub ? '<div class="mk-s mk-muted">' + sub + '</div>' : '') + '</div></div>' +
    '<div class="scr">' + body + '</div>' + (bar ? '<div class="bar">' + bar + '</div>' : '') + '</div>'));
}
