/* Filter and chips for the skills table. The table reads in full without this
   script; the controls only narrow or highlight it. No network, storage or
   external code. */
(() => {
  'use strict';

  const bar = document.querySelector('#skills-filter');
  const table = document.querySelector('#skills-table');
  if (!bar || !table) return;

  const buttons = [...bar.querySelectorAll('button[data-filter]')];
  const rows = [...table.querySelectorAll('tbody tr')];
  const skillRows = rows.filter(row => !row.classList.contains('skills-group') && row.querySelector('th'));
  const total = skillRows.length;
  const count = document.querySelector('#skills-count');
  let group = 'all';
  let picked = null;

  // One chip per skill, built from the table so the two cannot drift apart.
  const chips = document.createElement('div');
  chips.className = 'skills-chips';
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Highlight one skill');
  skillRows.forEach(row => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'skills-chip';
    chip.textContent = row.querySelector('th').textContent.trim();
    chip.setAttribute('aria-pressed', 'false');
    chip.addEventListener('click', () => pick(row));
    chips.append(chip);
  });

  function clearPick() {
    picked = null;
    skillRows.forEach(row => row.classList.remove('is-picked', 'is-dim'));
    [...chips.children].forEach(chip => chip.setAttribute('aria-pressed', 'false'));
  }

  function say() {
    if (!count) return;
    if (picked) {
      count.textContent = `Highlighting ${picked.querySelector('th').textContent.trim()}.`;
      return;
    }
    const shown = skillRows.filter(row => !row.hidden).length;
    count.textContent = group === 'all'
      ? `${total} skills, each with its evidence.`
      : `Showing ${shown} of ${total} skills.`;
  }

  function apply(next) {
    group = next;
    clearPick();
    rows.forEach(row => {
      row.hidden = !(group === 'all' || row.dataset.group === group);
    });
    [...chips.children].forEach((chip, index) => {
      chip.hidden = !(group === 'all' || skillRows[index].dataset.group === group);
    });
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === group)));
    say();
  }

  function pick(row) {
    if (picked === row) {
      clearPick();
      say();
      return;
    }
    clearPick();
    picked = row;
    skillRows.forEach(other => {
      other.classList.toggle('is-picked', other === row);
      other.classList.toggle('is-dim', other !== row);
    });
    [...chips.children].forEach((chip, index) => chip.setAttribute('aria-pressed', String(skillRows[index] === row)));
    say();
  }

  bar.hidden = false;
  bar.after(chips);
  bar.addEventListener('click', event => {
    const button = event.target.closest('button[data-filter]');
    if (button) apply(button.dataset.filter);
  });
  apply('all');
})();
