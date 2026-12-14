/* Filter for the skills table. The table reads in full without this script;
   the buttons only narrow it. No network calls, storage or external code. */
(() => {
  'use strict';

  const bar = document.querySelector('#skills-filter');
  const table = document.querySelector('#skills-table');
  if (!bar || !table) return;

  const buttons = [...bar.querySelectorAll('button[data-filter]')];
  const rows = [...table.querySelectorAll('tbody tr')];
  const total = rows.filter(row => !row.classList.contains('skills-group')).length;
  const count = document.querySelector('#skills-count');

  function apply(group) {
    let shown = 0;
    rows.forEach(row => {
      const match = group === 'all' || row.dataset.group === group;
      row.hidden = !match;
      if (match && !row.classList.contains('skills-group')) shown += 1;
    });
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === group)));
    if (count) {
      count.textContent = group === 'all'
        ? `${total} skills, each with its evidence.`
        : `Showing ${shown} of ${total} skills.`;
    }
  }

  bar.hidden = false;
  bar.addEventListener('click', event => {
    const button = event.target.closest('button[data-filter]');
    if (button) apply(button.dataset.filter);
  });
  apply('all');
})();
