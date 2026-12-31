(function () {
  'use strict';
  var PRESETS = {
    kids: { label: 'Kids', cols: 10, rows: 14 },
    easy: { label: 'Easy', cols: 15, rows: 21 },
    medium: { label: 'Medium', cols: 20, rows: 28 },
    hard: { label: 'Hard', cols: 28, rows: 38 }
  };
  var DIRS = [
    { k: 'N', dc: 0, dr: -1, opp: 'S' },
    { k: 'E', dc: 1, dr: 0, opp: 'W' },
    { k: 'S', dc: 0, dr: 1, opp: 'N' },
    { k: 'W', dc: -1, dr: 0, opp: 'E' }
  ];
  function el(id) { return document.getElementById(id); }
  function cleanTitle(v) { var t = String(v || '').replace(/\s+/g, ' ').trim(); return t || 'Maze Puzzles'; }
  function hashSeed(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function readOptions() {
    var p = PRESETS[el('presetSelect').value] || PRESETS.easy;
    return {
      title: cleanTitle(el('titleInput').value),
      preset: el('presetSelect').value,
      presetLabel: p.label, cols: p.cols, rows: p.rows,
      count: parseInt(el('countSelect').value, 10) || 4,
      perPage: parseInt(el('perPageSelect').value, 10) || 2,
      solutions: !!el('solutionsCheck').checked,
      seed: String(el('seedInput').value || '').trim(),
      paper: el('paperSelect').value,
      orientation: el('orientationSelect').value,
      theme: el('themeSelect').value
    };
  }
  function validate(o) {
    if (!PRESETS[o.preset]) return 'Pick a maze size.';
    if (!o.seed) return 'Add a seed code so this set can be rebuilt.';
    if (o.count < 1 || o.count > 8) return 'Choose between 1 and 8 mazes.';
    if ([1, 2, 4].indexOf(o.perPage) < 0) return 'Choose 1, 2 or 4 mazes per page.';
    return '';
  }
  function generate(o, index) {
    var cols = o.cols, rows = o.rows;
    var rand = mulberry32(hashSeed(o.seed + '#' + index));
    var cells = [], c, r, i;
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
      cells.push({ c: c, r: r, visited: false, walls: { N: true, E: true, S: true, W: true } });
    }
    function at(cc, rr) { return cells[rr * cols + cc]; }
    var stack = [at(0, 0)]; at(0, 0).visited = true;
    while (stack.length) {
      var cur = stack[stack.length - 1];
      var options = [];
      DIRS.forEach(function (d) {
        var nc = cur.c + d.dc, nr = cur.r + d.dr;
        if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && !at(nc, nr).visited) options.push({ d: d, cell: at(nc, nr) });
      });
      if (!options.length) { stack.pop(); continue; }
      var pick = options[Math.floor(rand() * options.length)];
      cur.walls[pick.d.k] = false;
      pick.cell.walls[pick.d.opp] = false;
      pick.cell.visited = true;
      stack.push(pick.cell);
    }
    at(0, 0).walls.N = false;
    at(cols - 1, rows - 1).walls.S = false;
    var startKey = '0,0', goalKey = (cols - 1) + ',' + (rows - 1);
    var prev = {}, seen = {}, queue = [[0, 0]]; seen[startKey] = true;
    while (queue.length) {
      var curPos = queue.shift(), key = curPos[0] + ',' + curPos[1];
      if (key === goalKey) break;
      var cell = at(curPos[0], curPos[1]);
      DIRS.forEach(function (d) {
        if (cell.walls[d.k]) return;
        var nc = curPos[0] + d.dc, nr = curPos[1] + d.dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) return;
        var nk = nc + ',' + nr;
        if (!seen[nk]) { seen[nk] = true; prev[nk] = key; queue.push([nc, nr]); }
      });
    }
    var path = [], k = goalKey;
    while (k) { var parts = k.split(','); path.push([parseInt(parts[0], 10), parseInt(parts[1], 10)]); k = prev[k]; }
    path.reverse();
    var sigParts = [];
    cells.forEach(function (cell) {
      if (!cell.walls.E) sigParts.push(cell.c + ',' + cell.r + '>E');
      if (!cell.walls.S) sigParts.push(cell.c + ',' + cell.r + '>S');
    });
    return { cells: cells, path: path, signature: sigParts.join(';') };
  }
  function mazeSvg(o, maze, withSolution) {
    var cols = o.cols, rows = o.rows;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 ' + cols + ' ' + rows);
    svg.setAttribute('class', 'maze-svg');
    svg.setAttribute('role', 'img');
    var d = '';
    maze.cells.forEach(function (cell) {
      if (cell.walls.N) d += 'M' + cell.c + ' ' + cell.r + 'h1';
      if (cell.walls.W) d += 'M' + cell.c + ' ' + cell.r + 'v1';
      if (cell.walls.E && cell.c === cols - 1) d += 'M' + (cell.c + 1) + ' ' + cell.r + 'v1';
      if (cell.walls.S && cell.r === rows - 1) d += 'M' + cell.c + ' ' + (cell.r + 1) + 'h1';
    });
    var pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    pathEl.setAttribute('d', d);
    pathEl.setAttribute('class', 'maze-walls');
    svg.appendChild(pathEl);
    if (withSolution) {
      var pts = maze.path.map(function (p) { return (p[0] + 0.5) + ',' + (p[1] + 0.5); }).join(' ');
      var line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      line.setAttribute('points', pts);
      line.setAttribute('class', 'maze-solution');
      svg.appendChild(line);
    }
    return svg;
  }
  var lastState = null;
  function chunk(arr, n) { var out = []; for (var i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; }
  function buildPage(o, mazes, kind, pageIndex, pageTotal) {
    var page = document.createElement('div');
    page.className = 'sheet-page';
    page.dataset.kind = kind;
    var head = document.createElement('div');
    head.className = 'sheet-head';
    var h = document.createElement('div'); h.className = 'sheet-title'; h.textContent = o.title;
    var sub = document.createElement('div'); sub.className = 'sheet-sub';
    sub.textContent = (kind === 'solutions' ? 'Solutions' : 'Puzzles') + ' · page ' + (pageIndex + 1) + ' of ' + pageTotal + ' · seed ' + o.seed;
    head.appendChild(h); head.appendChild(sub); page.appendChild(head);
    var grid = document.createElement('div');
    grid.className = 'maze-grid';
    grid.dataset.per = String(o.perPage);
    mazes.forEach(function (entry) {
      var card = document.createElement('div'); card.className = 'maze-card';
      var mh = document.createElement('div'); mh.className = 'maze-head';
      mh.textContent = 'Maze ' + (entry.index + 1) + ' · ' + o.presetLabel + ' ' + o.cols + ' × ' + o.rows;
      card.appendChild(mh);
      card.appendChild(mazeSvg(o, entry.maze, kind === 'solutions'));
      page.dataset['hasSolutionSvg'] = page.dataset['hasSolutionSvg'] || (kind === 'solutions' ? '1' : '0');
      grid.appendChild(card);
    });
    page.appendChild(grid);
    return page;
  }
  function render() {
    var o = readOptions();
    var error = validate(o);
    var sheet = el('sheet'), errBox = el('formError'), printBtn = el('printBtn');
    sheet.dataset.theme = o.theme; sheet.dataset.orientation = o.orientation; sheet.dataset.paper = o.paper;
    el('pageRule').textContent = '@page { size: ' + o.paper + ' ' + o.orientation + '; margin: 0; }';
    var base = { title: o.title, preset: o.preset, presetLabel: o.presetLabel, cols: o.cols, rows: o.rows, count: o.count, perPage: o.perPage, solutions: o.solutions, seed: o.seed, paper: o.paper, orientation: o.orientation, theme: o.theme };
    if (error) {
      errBox.textContent = error; errBox.hidden = false; printBtn.disabled = true;
      sheet.textContent = '';
      var msg = document.createElement('div'); msg.className = 'chart-error'; msg.textContent = error; sheet.appendChild(msg);
      el('sheetInfo').textContent = '';
      lastState = Object.assign({}, base, { valid: false, error: error, mazeCount: 0, puzzlePages: 0, solutionPages: 0, pageCount: 0, signatures: [], solutionLengths: [], svgCount: 0 });
      return lastState;
    }
    errBox.hidden = true; errBox.textContent = ''; printBtn.disabled = false;
    var entries = [];
    for (var i = 0; i < o.count; i++) entries.push({ index: i, maze: generate(o, i) });
    sheet.textContent = '';
    var groups = chunk(entries, o.perPage);
    groups.forEach(function (g, gi) { sheet.appendChild(buildPage(o, g, 'puzzles', gi, groups.length)); });
    if (o.solutions) groups.forEach(function (g, gi) { sheet.appendChild(buildPage(o, g, 'solutions', gi, groups.length)); });
    el('sheetInfo').textContent = o.count + ' mazes · ' + o.presetLabel + ' ' + o.cols + ' × ' + o.rows + ' · ' + o.perPage + ' per page · ' + (o.solutions ? 'solutions on' : 'solutions off') + ' · seed ' + o.seed + ' · ' + o.orientation + ' ' + o.paper + '.';
    lastState = Object.assign({}, base, {
      valid: true, error: '', mazeCount: entries.length,
      puzzlePages: groups.length, solutionPages: o.solutions ? groups.length : 0,
      pageCount: groups.length * (o.solutions ? 2 : 1),
      signatures: entries.map(function (e) { return e.maze.signature; }),
      solutionLengths: entries.map(function (e) { return e.maze.path.length; }),
      svgCount: document.querySelectorAll('#sheet svg.maze-svg').length
    });
    return lastState;
  }
  function newSeed() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 6; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    el('seedInput').value = 'maze-' + s;
    render();
  }
  function init() {
    var controls = document.querySelectorAll('input, select, textarea');
    Array.prototype.forEach.call(controls, function (c) { c.addEventListener('input', render); c.addEventListener('change', render); });
    el('newSeedBtn').addEventListener('click', newSeed);
    el('printBtn').addEventListener('click', function () { window.print(); });
    render();
  }
  window.MazePrint = { getState: function () { return lastState; }, render: render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
