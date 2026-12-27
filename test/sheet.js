// スプレッドシートの「公開用」タブを読んで、HPの各場所に表示する
//   data-sheet="news"（お知らせ） "shinkan"（新歓の日程） "result"（試合結果）
//   "fee" "tare" "total"（会費・垂れネーム・合計） "form"（入会フォームのリンク）
// 読めなかったときは、HTMLに書いてある内容がそのまま残る
(function () {
  var SHEET = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ_1kyCjt_txidFRoL32BnpmBglzUB0uOorzJC9aOLC4RXm92wN_NWGw8Q3j--LBqRfrF1NnMtp1hUm/pub?gid=926957873&single=true&output=csv';
  var bar = document.getElementById('test-bar');

  function $(k) { return document.querySelector('[data-sheet="' + k + '"]'); }

  /*<共有>*/
  function el(tag, text, cls) {
    var e = document.createElement(tag);
    if (text) e.textContent = text;   // 文字として入れるので、タグが書かれていても動かない
    if (cls) e.className = cls;
    return e;
  }

  /*</共有>*/

  // CSVを行と列に分ける（文の中のカンマや改行、" にも対応）
  function parse(text) {
    var rows = [], row = [], cell = '', quoted = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (quoted) {
        if (c !== '"') cell += c;
        else if (text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  // 「公開用」タブの、指定した見出しから始まる部分だけを取り出す
  function block(rows, start, heads) {
    if (heads.some(function (h, i) { return (rows[0][start + i] || '').trim() !== h; })) return null;
    return rows.slice(1).map(function (r) {
      return heads.map(function (h, i) { return (r[start + i] || '').trim(); });
    }).filter(function (r) { return r.some(function (c) { return c && c !== 'FALSE'; }); });
  }

  /*<共有>*/
  function toDate(s) {
    var m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
    return m ? { y: +m[1], m: +m[2], d: +m[3], key: m[1] + '/' + ('0' + m[2]).slice(-2) + '/' + ('0' + m[3]).slice(-2) } : null;
  }

  function news(list, rows) {
    var pin = list.querySelector('.pin-ico');
    var items = rows.map(function (r, i) { return { date: toDate(r[0]), text: r[1], pin: /^true$/i.test(r[2]), i: i }; })
      .filter(function (r) { return r.date && r.text; })
      .sort(function (a, b) { return (b.pin - a.pin) || b.date.key.localeCompare(a.date.key) || b.i - a.i; });
    list.textContent = '';
    items.forEach(function (r) {
      var li = el('li', '', r.pin ? 'pinned' : '');
      li.append(el('time', r.date.key), el('span', r.text));
      if (r.pin && pin) li.append(pin.cloneNode(true));
      list.append(li);
    });
    if (!items.length) { var li = el('li'); li.append(el('span', 'お知らせはまだありません。')); list.append(li); }
    var hint = document.querySelector('.news-hint');
    if (hint) {
      hint.hidden = list.scrollHeight <= list.clientHeight + 1;
      hint.textContent = hint.hidden ? '' : '枠の中をスクロールすると過去のお知らせが見られます';
    }
  }

  function shinkan(box, rows) {
    rows = rows.filter(function (r) { return r[0] && r[1]; });
    if (!rows.length) return;   // 日程がないときは「決まり次第お知らせします」の文を残す
    var table = el('table', '', 'info');
    rows.forEach(function (r) {
      var tr = el('tr'), td = el('td', r[1]);
      if (r[2]) td.append(el('br'), r[2]);
      tr.append(el('th', r[0]), td);
      table.append(tr);
    });
    box.textContent = '';
    box.append(table);
  }

  function result(box, rows) {
    var years = {};
    rows.map(function (r, i) { return { date: toDate(r[0]), game: r[1], div: r[2], res: r[3], mem: r[4], i: i }; })
      .filter(function (r) { return r.date && r.game && r.res; })
      .sort(function (a, b) { return a.date.key.localeCompare(b.date.key) || a.i - b.i; })
      .forEach(function (r) {
        var y = r.date.m >= 4 ? r.date.y : r.date.y - 1;   // 年度は4月始まり
        var name = '【' + r.game + '(' + r.date.m + '/' + r.date.d + ')】';
        var g = years[y] = years[y] || [];
        var match = g.filter(function (m) { return m.name === name; })[0];
        if (!match) g.push(match = { name: name, lines: [] });
        match.lines.push((r.div ? r.div + '：' : '') + r.res + (r.mem ? '(' + r.mem + ')' : ''));
      });
    var order = Object.keys(years).sort().reverse();
    if (!order.length) return;
    var fixed = {};   // HTMLに書いてある年度
    document.querySelectorAll('details.year').forEach(function (d) {
      d.open = false;
      fixed[d.querySelector('summary').textContent.trim().slice(0, 4)] = d;
    });
    box.textContent = '';
    order.forEach(function (y, i) {
      var old = fixed[y];
      var join = !!(old && old.querySelector('.match'));   // 結果が書いてある年度には、続きとして足す
      if (old && !join) old.hidden = true;                 // 「準備中」の年度は入れ替える
      var d = join ? old : el('details', '', 'year'), body = join ? old.querySelector('.body') : el('div', '', 'body');
      d.open = i === 0;
      years[y].forEach(function (m) {
        var div = el('div', '', 'match');
        div.append(el('h4', m.name));
        m.lines.forEach(function (t) { div.append(el('p', t)); });
        body.append(div);
      });
      if (join) return;
      d.append(el('summary', y + '年度'), body);
      var older = Array.prototype.filter.call(document.querySelectorAll('details.year:not([hidden])'), function (e) {
        return e.querySelector('summary').textContent.trim().slice(0, 4) < y;
      })[0];
      if (older) older.before(d); else box.append(d);
    });
  }

  function settings(rows) {
    var v = {};
    rows.forEach(function (r) { v[r[0]] = r[1]; });
    var yen = function (s) { return /^\d+$/.test(s || '') ? Number(s) : null; };
    var fee = yen(v.fee), tare = yen(v.tare);
    var set = function (k, n) { if ($(k) && n != null) $(k).textContent = n.toLocaleString('ja-JP'); };
    set('fee', fee);
    set('tare', tare);
    if (fee != null && tare != null) set('total', fee + tare);
    if ($('form') && /^https:\/\/\S+$/.test(v.form || '')) $('form').href = v.form;
  }

  /*</共有>*/

  fetch(SHEET, { cache: 'no-store' }).then(function (res) {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.text();
  }).then(function (text) {
    var rows = parse(text.replace(/^\uFEFF/, ''));
    var a = rows.length && block(rows, 0, ['日付', '内容', '固定']);
    if (!a) throw new Error('シートの形が違います');
    var b = block(rows, 4, ['項目', '日時', '場所・備考']);
    var c = block(rows, 8, ['試合の日付', '大会名', '部門', '結果', 'メンバー']);
    var d = block(rows, 14, ['設定', '値']);
    if ($('news')) news($('news'), a);
    if ($('shinkan') && b) shinkan($('shinkan'), b);
    if ($('result') && c) result($('result'), c);
    if (d) settings(d);
    if (bar) {
      bar.textContent = b && c && d
        ? 'テスト用ページ：シートを読み込みました（お知らせ' + a.length + '・新歓' + b.length + '・試合結果' + c.length + '・設定' + d.length + '／' + new Date().toLocaleTimeString('ja-JP') + '）'
        : 'テスト用ページ：お知らせだけ読み込みました。Apps Scriptで setup を実行してください。';
    }
  }).catch(function (e) {
    if (bar) bar.textContent = 'テスト用ページ：シートを読めませんでした（' + e.message + '）。下は元の内容です。';
  });
})();
