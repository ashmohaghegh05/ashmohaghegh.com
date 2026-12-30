// Research: arrow keys move between projects, and each has its own link (#phantom-cities).
const tabs = [...document.querySelectorAll('[role=tab]')];
if (tabs.length) {
  const show = tab => tabs.forEach(x => {
    const on = x === tab;
    x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
    document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
  });
  const fromHash = () => { const x = tabs.find(x => '#' + x.dataset.slug === location.hash); if (x) show(x); };
  tabs.forEach((x, n) => {
    x.addEventListener('click', () => { show(x); history.replaceState(null, '', '#' + x.dataset.slug); });
    x.addEventListener('keydown', e => {
      const to = { ArrowDown: n + 1, ArrowRight: n + 1, ArrowUp: n - 1, ArrowLeft: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault(); const y = tabs[(to + tabs.length) % tabs.length]; y.click(); y.focus();
    });
  });
  addEventListener('hashchange', fromHash); fromHash();
}
