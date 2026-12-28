/* Пользовательские наборы работ. Хранятся отдельно от смет. */
(() => {
  'use strict';
  const KEY = 'smeta-work-templates-v1';
  let templates = [];
  try { const saved = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(saved)) templates = saved; } catch (_) {}
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'template-launch'; button.textContent = '▦ Шаблоны работ';
  const filters = document.querySelector('.filters');
  filters.parentNode.insertBefore(button, filters);
  const overlay = document.createElement('div'); overlay.className = 'template-overlay'; overlay.hidden = true;
  overlay.innerHTML = '<div class="template-dialog" role="dialog" aria-modal="true" aria-label="Шаблоны работ"><div class="template-head"><strong id="tpl-title">Шаблоны работ</strong><button type="button" id="tpl-close" aria-label="Закрыть">✕</button></div><div id="tpl-content"></div></div>';
  document.body.append(overlay);
  const content = overlay.querySelector('#tpl-content');
  const title = overlay.querySelector('#tpl-title');
  const close = () => { overlay.hidden = true; document.body.classList.remove('template-locked'); };
  overlay.querySelector('#tpl-close').onclick = close;
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !overlay.hidden) close(); });
  const open = () => { if (!Array.isArray(works) || !works.length || !state) { alert('Сначала откройте смету и дождитесь загрузки прайса.'); return; } overlay.hidden = false; document.body.classList.add('template-locked'); showList(); };
  button.onclick = open;
  function el(tag, text, cls, parent = content) { const x = document.createElement(tag); if (text != null) x.textContent = text; if (cls) x.className = cls; parent.append(x); return x; }
  function btn(text, fn, cls, parent) { const b = el('button', text, cls, parent); b.type = 'button'; b.onclick = fn; return b; }
  function persist(next) { try { localStorage.setItem(KEY, JSON.stringify(next)); templates = next; return true; } catch (_) { alert('Не удалось сохранить шаблоны. Проверьте свободное место в браузере.'); return false; } }
  function showList() {
    title.textContent = 'Шаблоны работ'; content.replaceChildren();
    el('p', 'Выберите готовый набор для текущего помещения или создайте свой.', 'template-hint');
    btn('+ Создать шаблон', () => editTemplate(), 'template-primary template-wide');
    if (!templates.length) el('p', 'Пока нет шаблонов. Создайте первый набор из вашего прайса.', 'template-empty');
    templates.forEach(t => {
      const card = el('div', null, 'template-card');
      el('strong', t.name, '', card);
      el('small', `${t.codes.length} позиций`, '', card);
      const actions = el('div', null, 'template-actions', card);
      btn('Добавить в смету', () => applyTemplate(t), 'template-primary', actions);
      btn('Изменить', () => editTemplate(t), '', actions);
      btn('Удалить', () => {
        if (!confirm(`Удалить шаблон «${t.name}»? Работы в сметах останутся.`)) return;
        if (persist(templates.filter(x => x.id !== t.id))) showList();
      }, 'template-danger', actions);
    });
  }
  function editTemplate(existing) {
    title.textContent = existing ? 'Изменить шаблон' : 'Создать шаблон'; content.replaceChildren();
    const nameLabel = el('label', 'Название шаблона', 'template-field');
    const name = el('input', null, '', nameLabel); name.type = 'text'; name.placeholder = 'Например, Подготовка под обои'; name.value = existing?.name || '';
    const search = el('input', null, 'template-search'); search.type = 'search'; search.placeholder = 'Поиск по названию работы';
    const count = el('p', '', 'template-hint');
    const list = el('div', null, 'template-work-list');
    const selected = new Set(existing?.codes || []);
    const unique = [...new Map(works.map(w => [w.code, w])).values()];
    // Та же иерархия, что и в основном справочнике: этап → подраздел → работы.
    const stageNames = [...new Set(unique.flatMap(w => w.stages || [w.stage]))];
    const groups = stageNames.map(stage => {
      const sections = new Map();
      unique.filter(w => (w.stages || [w.stage]).includes(stage)).forEach(w => {
        if (!sections.has(w.section)) sections.set(w.section, []);
        sections.get(w.section).push(w);
      });
      return { stage, sections };
    });
    const expandedStages = new Set();
    const expandedSections = new Set();
    const normalize = s => String(s || '').toLowerCase().replace(/ё/g, 'е');
    const updateCount = () => { count.textContent = `Выбрано работ: ${selected.size}`; };
    function makeWorkRow(w, parent) {
      const label = el('label', null, 'template-work', parent);
      const cb = el('input', null, '', label);
      cb.type = 'checkbox'; cb.checked = selected.has(w.code);
      cb.onchange = () => {
        if (cb.checked) selected.add(w.code); else selected.delete(w.code);
        updateCount(); updateBadges();
      };
      const detail = el('span', null, '', label);
      el('span', w.name, '', detail);
      el('small', w.unit, '', detail);
    }
    function updateBadges() {
      list.querySelectorAll('[data-tpl-stage]').forEach(node => {
        const stage = node.dataset.tplStage;
        const codes = new Set(unique.filter(w => (w.stages || [w.stage]).includes(stage) && selected.has(w.code)).map(w => w.code));
        node.querySelector(':scope > summary small').textContent = codes.size ? `выбрано ${codes.size}` : '';
      });
      list.querySelectorAll('[data-tpl-section]').forEach(node => {
        const codes = new Set((node.workList || []).filter(w => selected.has(w.code)).map(w => w.code));
        node.querySelector(':scope > summary small').textContent = codes.size ? `выбрано ${codes.size}` : (node.workList || []).length;
      });
    }
    function paint() {
      list.replaceChildren(); updateCount();
      const q = normalize(search.value).trim();
      let found = 0;
      groups.forEach(({stage, sections}) => {
        const matchingSections = [...sections].map(([section, rows]) => {
          const stageMatch = normalize(stageTitle(stage)).includes(q) || normalize(section).includes(q);
          return [section, q ? rows.filter(w => stageMatch || normalize(w.name).includes(q)) : rows];
        }).filter(([,rows]) => rows.length);
        if (!matchingSections.length) return;
        found += matchingSections.reduce((n,[,rows]) => n + rows.length,0);
        const stageNode = el('details', null, 'stage-group template-stage', list);
        stageNode.dataset.tplStage = stage;
        const stageSummary = el('summary', null, '', stageNode);
        el('span', stageTitle(stage), '', stageSummary);
        el('small', '', '', stageSummary);
        stageNode.open = !!q || expandedStages.has(stage);
        stageNode.addEventListener('toggle', () => {
          if (stageNode.open) expandedStages.add(stage); else expandedStages.delete(stage);
        });
        matchingSections.forEach(([section, rows]) => {
          const sectionKey = `${stage}|${section}`;
          const sectionNode = el('details', null, 'section template-section', stageNode);
          sectionNode.dataset.tplSection = sectionKey;
          sectionNode.workList = rows;
          const summary = el('summary', null, '', sectionNode);
          el('span', section, '', summary);
          el('small', '', '', summary);
          const solo = sections.size === 1;
          if (solo) sectionNode.classList.add('solo');
          sectionNode.open = !!q || (solo && stageNode.open) || expandedSections.has(sectionKey);
          const fill = () => {
            if (sectionNode.dataset.filled) return;
            sectionNode.dataset.filled = '1';
            rows.forEach(w => makeWorkRow(w, sectionNode));
          };
          if (sectionNode.open) fill();
          sectionNode.addEventListener('toggle', () => {
            if (sectionNode.open) { expandedSections.add(sectionKey); fill(); }
            else expandedSections.delete(sectionKey);
          });
          if (solo) stageNode.addEventListener('toggle', () => {
            if (stageNode.open) { sectionNode.open = true; fill(); }
          });
        });
      });
      if (!found) el('p', 'Работы не найдены', 'template-hint', list);
      updateBadges();
    }
    search.oninput = paint; paint();
    const actions = el('div', null, 'template-actions template-bottom');
    btn('Отмена', showList, '', actions);
    btn('Сохранить шаблон', () => {
      const n = name.value.trim();
      if (!n) { alert('Введите название шаблона.'); name.focus(); return; }
      if (!selected.size) { alert('Выберите хотя бы одну работу.'); return; }
      const updated = { id: existing?.id || `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: n, codes: [...selected] };
      const next = existing ? templates.map(t => t.id === existing.id ? updated : t) : [...templates, updated];
      if (persist(next)) showList();
    }, 'template-primary', actions);
  }
  function applyTemplate(t) {
    const room = current();
    if (!room || !room.picked) { alert('Сначала выберите помещение.'); return; }
    let added = 0, missing = 0;
    for (const code of t.codes) {
      const w = worksByCode.get(code);
      if (!w) { missing++; continue; }
      if (room.picked[code]) continue;
      const price = unitPrice(w);
      room.picked[code] = { qty: String(autoQty(w, measure(room))).replace('.', ','), manual: false, ...(state.sourceDate ? { fixed: price } : {}) };
      added++;
    }
    if (added) {
      save(); renderAll();
      // Выбранные работы легко найти сразу после применения шаблона.
      els.search.value = ''; els.only.checked = true; applyFilter();
    }
    close();
    alert(`Шаблон «${t.name}»: добавлено ${added} работ.${missing ? ` Не найдено в текущем прайсе: ${missing}.` : ''}${!added && !missing ? ' Все работы уже были выбраны.' : ''}`);
  }
})();
