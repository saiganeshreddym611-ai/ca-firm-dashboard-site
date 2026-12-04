/* Help panel: the ⓘ button at the top left opens the pages from docs/help/
   (CA.HELP, generated into js/help-data.js by scripts/build-app-data.mjs).
   A small Markdown renderer covers what those pages use: headings, lists,
   tables, code, bold and links. */
(() => {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pages = () => CA.HELP || [];
  let current = null;

  // Links to another help page open it; web links open a new tab; links to
  // repo files are shown as plain names (the files are not in the dashboard).
  function inline(text) {
    let s = esc(text);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) => {
      const page = pages().find(p => p.file === href.replace(/^\.\//, '').split('#')[0]);
      if (page) return `<a href="#" data-help-page="${page.id}">${label}</a>`;
      if (/^https?:/.test(href)) return `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;
      return `<span class="help-ref" title="${href}">${label}</span>`;
    });
    return s;
  }

  function markdown(md) {
    const lines = md.split('\n');
    const out = [];
    let i = 0;
    const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    while (i < lines.length) {
      const line = lines[i];
      if (/^```/.test(line)) {
        const code = [];
        for (i++; i < lines.length && !/^```/.test(lines[i]); i++) code.push(lines[i]);
        out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`); i++;
      } else if (/^#{1,4} /.test(line)) {
        const level = Math.min(line.match(/^#+/)[0].length + 1, 5);
        out.push(`<h${level}>${inline(line.replace(/^#+ /, ''))}</h${level}>`); i++;
      } else if (/^\s*\|/.test(line)) {
        const rows = [];
        for (; i < lines.length && /^\s*\|/.test(lines[i]); i++) rows.push(lines[i]);
        const body = rows.filter((r, n) => n !== 1 || !/^[\s|:-]+$/.test(r));
        const head = cells(body.shift());
        out.push(`<div class="table-scroll"><table class="table help-table"><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead>`
          + `<tbody>${body.map(r => `<tr>${cells(r).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      } else if (/^\s*([-*]|\d+\.) /.test(line)) {
        const ordered = /^\s*\d+\./.test(line);
        const items = [];
        for (; i < lines.length && /^\s*([-*]|\d+\.) |^\s{2,}\S/.test(lines[i]); i++) {
          if (/^\s*([-*]|\d+\.) /.test(lines[i])) items.push(lines[i].replace(/^\s*([-*]|\d+\.) /, ''));
          else items[items.length - 1] += ' ' + lines[i].trim();
        }
        const tag = ordered ? 'ol' : 'ul';
        out.push(`<${tag}>${items.map(t => `<li>${inline(t)}</li>`).join('')}</${tag}>`);
      } else if (!line.trim()) {
        i++;
      } else {
        const para = [];
        for (; i < lines.length && lines[i].trim() && !/^(#|```|\s*\||\s*([-*]|\d+\.) )/.test(lines[i]); i++) para.push(lines[i].trim());
        out.push(`<p>${inline(para.join(' '))}</p>`);
      }
    }
    return out.join('\n');
  }

  function show(id) {
    const page = pages().find(p => p.id === id) || pages()[0];
    if (!page) return;
    current = page.id;
    const root = document.getElementById('help');
    root.querySelector('.help-body').innerHTML = markdown(page.md);
    root.querySelector('.help-body').scrollTop = 0;
    root.querySelectorAll('[data-help-page]').forEach(a => {
      if (a.closest('.help-toc')) a.toggleAttribute('aria-current', a.dataset.helpPage === current);
    });
  }

  function open(id) {
    const root = document.getElementById('help');
    root.hidden = false;
    document.getElementById('help-btn').setAttribute('aria-expanded', 'true');
    show(id || current);
    root.querySelector('.help-close').focus();
  }

  function close() {
    document.getElementById('help').hidden = true;
    const btn = document.getElementById('help-btn');
    btn.setAttribute('aria-expanded', 'false');
    btn.focus();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const root = document.getElementById('help');
    root.innerHTML = `
      <div class="help-backdrop" data-help-close></div>
      <aside class="help-panel" role="dialog" aria-modal="true" aria-labelledby="help-title">
        <div class="help-head">
          <span class="card-kicker">How this works</span>
          <h2 id="help-title">Help</h2>
          <button class="btn btn-ghost help-close" type="button" data-help-close aria-label="Close help">Close</button>
        </div>
        <nav class="help-toc" aria-label="Help topics">${pages().map(p => `<a href="#" data-help-page="${p.id}">${esc(p.title)}</a>`).join('')}</nav>
        <div class="help-body"></div>
      </aside>`;
    document.getElementById('help-btn').addEventListener('click', () => (root.hidden ? open() : close()));
    root.addEventListener('click', e => {
      const link = e.target.closest('[data-help-page]');
      if (link) { e.preventDefault(); show(link.dataset.helpPage); return; }
      if (e.target.closest('[data-help-close]')) close();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !root.hidden) close(); });
  });
})();
