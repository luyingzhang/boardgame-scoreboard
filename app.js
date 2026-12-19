(function () {
  'use strict';
  var KEY = 'boardgame-scoreboard-v1';
  var app = document.getElementById('app');
  var RULES = window.RULESETS;
  var state, history;

  function ruleOf(id) { return RULES.filter(function (r) { return r.id === id; })[0] || RULES[0]; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function defaultState() {
    var r = RULES[0];
    return { phase: 'setup', ruleId: r.id, target: r.target, starter: 0, triggerIdx: null,
      players: [1, 2, 3, 4].map(function (i) { return blank('玩家' + i); }), count: 2 };
  }
  function blank(name) { return { name: name, dev: 0, noble: 0, other: 0, cards: 0 }; }

  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.state && Array.isArray(d.state.players)) { state = d.state; history = d.history || []; return; }
    } catch (e) {}
    state = defaultState(); history = [];
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ state: state, history: history })); } catch (e) {}
  }
  function snapshot() {
    history.push(JSON.stringify(state));
    if (history.length > 200) history.shift();
  }

  function active() { return state.players.slice(0, state.count); }
  function total(p) { return (p.dev | 0) + (p.noble | 0) + (p.other | 0); }

  function updateTrigger() {
    var rule = ruleOf(state.ruleId), ps = active();
    var reached = ps.map(function (p, i) { return total(p) >= state.target ? i : -1; }).filter(function (i) { return i >= 0; });
    if (!rule.finalRound || !reached.length) { state.triggerIdx = null; return; }
    if (state.triggerIdx == null || reached.indexOf(state.triggerIdx) < 0) state.triggerIdx = reached[0];
  }

  function ranking() {
    var rule = ruleOf(state.ruleId);
    var list = active().map(function (p, i) { return { p: p, i: i, s: total(p), c: p.cards | 0 }; });
    function cmp(a, b) {
      if (b.s !== a.s) return b.s - a.s;
      if (rule.countField && rule.tiebreak === 'fewerCount') return a.c - b.c;
      if (rule.countField && rule.tiebreak === 'moreCount') return b.c - a.c;
      return 0;
    }
    list.sort(cmp);
    list.forEach(function (x, k) { x.rank = (k > 0 && cmp(list[k - 1], x) === 0) ? list[k - 1].rank : k + 1; });
    return list;
  }

  /* ---------- 畫面 ---------- */
  function renderSetup() {
    var rule = ruleOf(state.ruleId), h = '';
    h += '<div class="panel"><h2>開新局</h2>';
    h += '<label for="rule">遊戲規則</label><select id="rule">' + RULES.map(function (r) {
      return '<option value="' + r.id + '"' + (r.id === state.ruleId ? ' selected' : '') + '>' + esc(r.name) + '</option>';
    }).join('') + '</select>';
    h += '<label id="cntLbl">玩家人數</label><div class="seg" role="group" aria-labelledby="cntLbl">' + [2, 3, 4].map(function (n) {
      return '<button type="button" class="btn" data-act="count" data-n="' + n + '" aria-pressed="' + (state.count === n) + '">' + n + ' 人</button>';
    }).join('') + '</div>';
    for (var i = 0; i < state.count; i++) {
      h += '<label for="name' + i + '">玩家 ' + (i + 1) + ' 暱稱（可用代號）</label><input type="text" id="name' + i + '" data-name="' + i + '" maxlength="12" value="' + esc(state.players[i].name) + '">';
    }
    h += '<label for="starter">起始玩家（第一個出手）</label><select id="starter">' + active().map(function (p, i) {
      return '<option value="' + i + '"' + (i === state.starter ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(p.name) + '</option>';
    }).join('') + '</select>';
    h += '<label for="target">目標分數</label><input type="number" id="target" inputmode="numeric" min="1" max="999" value="' + state.target + '">';
    h += '<p class="hint">' + (rule.finalRound ? '有人達標後，玩到本輪結束（起始玩家前一位出手完）。' : '此規則沒有最後一輪。') + '</p>';
    h += '<div class="bar"><button type="button" class="btn primary full" data-act="start">開始遊戲</button></div></div>';
    app.innerHTML = h;
  }

  function stepper(i, key, label, val, extra) {
    return '<div class="row' + (extra || '') + '"><span class="lbl" id="l' + i + key + '">' + esc(label) + '</span>' +
      '<button type="button" class="btn" data-act="adj" data-i="' + i + '" data-k="' + key + '" data-d="-1" aria-label="' + esc(label) + ' 減一">−1</button>' +
      '<span class="val" aria-labelledby="l' + i + key + '">' + val + '</span>' +
      '<button type="button" class="btn" data-act="adj" data-i="' + i + '" data-k="' + key + '" data-d="1" aria-label="' + esc(label) + ' 加一">+1</button></div>';
  }

  function renderPlay() {
    var rule = ruleOf(state.ruleId), ps = active(), n = ps.length, ended = state.phase === 'ended', h = '';
    updateTrigger();
    var lastIdx = (state.starter + n - 1) % n;

    if (ended) {
      var rk = ranking();
      h += '<div class="banner done"><strong>🏆 遊戲結束</strong>優勝：' + rk.filter(function (x) { return x.rank === 1; }).map(function (x) { return esc(x.p.name); }).join('、') + '</div>';
      h += '<div class="panel"><h2>最終排名</h2>';
      rk.forEach(function (x) {
        h += '<div class="rank"><span class="no">' + x.rank + '</span><span><b>' + esc(x.p.name) + '</b>　' + x.s + ' 分' +
          (rule.countField ? '（' + esc(rule.countField.label) + ' ' + x.c + '）' : '') + '</span></div>';
      });
      if (rule.countField && rule.tiebreak !== 'none') h += '<p class="hint">同分時依「' + esc(rule.countField.label) + (rule.tiebreak === 'fewerCount' ? '較少' : '較多') + '者勝」判定。</p>';
      h += '</div>';
    } else if (state.triggerIdx != null) {
      h += '<div class="banner" role="alert"><strong>⚠ 進入最後一輪！</strong>' + esc(ps[state.triggerIdx].name) + ' 已達 ' + state.target + ' 分。' +
        '起始玩家：<u>' + esc(ps[state.starter].name) + '</u>。其他人要玩到「' + esc(ps[lastIdx].name) + '」出手完才結束' +
        (state.triggerIdx === lastIdx ? '（本輪已是最後一位，可結算）' : '') + '。</div>';
    } else {
      h += '<div class="panel">目標 <b>' + state.target + '</b> 分　起始玩家：<b>' + esc(ps[state.starter].name) + '</b></div>';
    }

    ps.forEach(function (p, i) {
      var t = total(p);
      h += '<section class="panel" aria-label="' + esc(p.name) + '"><div class="phead"><span class="pname">' + esc(p.name) +
        (i === state.starter ? '<span class="tag">起始</span>' : '') + (i === lastIdx && state.triggerIdx != null && !ended ? '<span class="tag">本輪最後</span>' : '') +
        '</span><span class="total' + (t >= state.target ? ' reached' : '') + '" aria-label="總分 ' + t + '">' + t + '</span></div>';
      if (!ended) {
        rule.scoreFields.forEach(function (f) { h += stepper(i, f.key, f.label, p[f.key] | 0); });
        if (rule.countField) h += stepper(i, rule.countField.key, rule.countField.label, p[rule.countField.key] | 0, ' count');
      } else {
        h += '<p class="hint">' + rule.scoreFields.map(function (f) { return esc(f.label) + ' ' + (p[f.key] | 0); }).join('・') + '</p>';
      }
      h += '</section>';
    });

    h += '<div class="bar">';
    h += '<button type="button" class="btn" data-act="undo"' + (history.length ? '' : ' disabled') + '>↶ 復原上一步</button>';
    if (!ended) h += '<button type="button" class="btn primary" data-act="finish">結束並結算</button>';
    else h += '<button type="button" class="btn" data-act="reopen">回到計分</button>';
    h += '<button type="button" class="btn danger full" data-act="reset">重置開新局</button></div>';
    app.innerHTML = h;
  }

  function render(focusSel) {
    if (state.phase === 'setup') renderSetup(); else renderPlay();
    if (focusSel) { var el = app.querySelector(focusSel); if (el && !el.disabled) el.focus(); }
  }

  /* ---------- 事件 ---------- */
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.dataset.act;
    if (act === 'count') { state.count = +b.dataset.n; if (state.starter >= state.count) state.starter = 0; save(); render('[data-n="' + state.count + '"]'); }
    else if (act === 'start') {
      var t = parseInt(document.getElementById('target').value, 10);
      state.target = t > 0 ? t : ruleOf(state.ruleId).target;
      state.players.forEach(function (p, i) { var nm = (p.name || '').trim(); p.name = nm || '玩家' + (i + 1); p.dev = p.noble = p.other = p.cards = 0; });
      state.triggerIdx = null; state.phase = 'play'; history = []; save(); render();
    }
    else if (act === 'adj') {
      var i = +b.dataset.i, k = b.dataset.k, d = +b.dataset.d, p = state.players[i];
      var nv = (p[k] | 0) + d;
      if (k === 'cards' && nv < 0) return;
      if (Math.abs(nv) > 999) return;
      snapshot(); p[k] = nv; updateTrigger(); save();
      render('[data-act="adj"][data-i="' + i + '"][data-k="' + k + '"][data-d="' + d + '"]');
    }
    else if (act === 'undo') {
      if (!history.length) return;
      state = JSON.parse(history.pop()); save(); render('[data-act="undo"]');
    }
    else if (act === 'finish') { if (confirm('確定結束並結算嗎？（可再按「回到計分」修改）')) { snapshot(); state.phase = 'ended'; save(); render(); } }
    else if (act === 'reopen') { snapshot(); state.phase = 'play'; save(); render(); }
    else if (act === 'reset') {
      if (confirm('確定要重置並開新局？目前資料與復原紀錄都會清除。')) {
        var old = state; state = defaultState();
        state.ruleId = old.ruleId; state.target = old.target; state.count = old.count;
        old.players.forEach(function (p, i) { state.players[i].name = p.name; });
        history = []; save(); render();
      }
    }
  });
  app.addEventListener('input', function (e) {
    var t = e.target;
    if (t.dataset.name != null) { state.players[+t.dataset.name].name = t.value; save(); var s = document.getElementById('starter'); if (s) { var o = s.options[+t.dataset.name]; if (o) o.textContent = (+t.dataset.name + 1) + '. ' + t.value; } }
    else if (t.id === 'target') { var v = parseInt(t.value, 10); if (v > 0) { state.target = v; save(); } }
  });
  app.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'rule') { state.ruleId = t.value; state.target = ruleOf(t.value).target; save(); render('#rule'); }
    else if (t.id === 'starter') { state.starter = +t.value; save(); }
  });

  var help = document.getElementById('help');
  document.getElementById('helpBtn').addEventListener('click', function () { if (help.showModal) help.showModal(); else help.setAttribute('open', ''); });
  document.getElementById('helpClose').addEventListener('click', function () { if (help.close) help.close(); else help.removeAttribute('open'); });

  load(); render();
})();
