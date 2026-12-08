/* DOM Concierge — Turnkey Auto-Advance Hooks & Floating Control Dock (v1 compatible) */
(function (global) {
  'use strict';

  function isTextInput(el) {
    if (!el || !el.tagName) return false;
    const tag = el.tagName.toLowerCase();
    if (tag === 'textarea') return true;
    if (el.isContentEditable) return true;
    if (tag === 'input') {
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'image'].includes(type);
    }
    return false;
  }

  function isChangeControl(el) {
    if (!el || !el.tagName) return false;
    const tag = el.tagName.toLowerCase();
    if (tag === 'select') return true;
    if (tag === 'input') {
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      return ['checkbox', 'radio', 'range', 'color', 'file'].includes(type);
    }
    return false;
  }

  function isElementVisible(el) {
    return Boolean(el && el.isConnected && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  }

  function resolveStepTarget(step) {
    if (!step) return null;
    if (typeof global.Concierge?.resolveTarget === 'function') {
      return global.Concierge.resolveTarget(step);
    }
    if (typeof step.elementId === 'string' && step.elementId.trim()) {
      const byId = document.getElementById(step.elementId);
      if (byId) return byId;
    }
    if (typeof step.selector === 'string' && step.selector.trim()) {
      try { return document.querySelector(step.selector); } catch (_) { return null; }
    }
    return null;
  }

  /**
   * Wires automatic step progression and dynamic target visibility recovery to a Concierge instance.
   */
  function bindAutoAdvance(concierge, { enabled = true, delayMs = 90 } = {}) {
    let autoEnabled = Boolean(enabled);
    let pendingStepId = null;

    function scheduleAdvance(expectedStepId) {
      if (!autoEnabled || !concierge.step || concierge.step.id !== expectedStepId) return;
      if (['stopped', 'complete'].includes(concierge.state)) return;
      if (concierge.step.next.length !== 1) return;
      if (pendingStepId === expectedStepId) return;
      pendingStepId = expectedStepId;

      setTimeout(() => {
        if (pendingStepId === expectedStepId) pendingStepId = null;
        if (!autoEnabled || !concierge.step || concierge.step.id !== expectedStepId) return;
        if (['stopped', 'complete'].includes(concierge.state)) return;
        if (concierge.step.next.length === 1) {
          concierge.next();
        }
      }, delayMs);
    }

    function onClick(e) {
      if (!autoEnabled || !concierge.step || ['stopped', 'complete'].includes(concierge.state)) return;
      if (e.composedPath().some(n => n?.hasAttribute?.('data-concierge-control'))) return;
      const target = resolveStepTarget(concierge.step);
      if (!target || !(e.target === target || target.contains(e.target))) return;
      if (isTextInput(target) || isChangeControl(target)) return;
      if (target.tagName.toLowerCase() === 'form') return;
      scheduleAdvance(concierge.step.id);
    }

    function onChange(e) {
      if (!autoEnabled || !concierge.step || ['stopped', 'complete'].includes(concierge.state)) return;
      const target = resolveStepTarget(concierge.step);
      if (!target || !(e.target === target || target.contains(e.target))) return;
      if (isTextInput(e.target) && !String(e.target.value || '').trim()) return;
      scheduleAdvance(concierge.step.id);
    }

    function onKeyDown(e) {
      if (e.key !== 'Enter' || e.shiftKey) return;
      if (!autoEnabled || !concierge.step || ['stopped', 'complete'].includes(concierge.state)) return;
      const target = resolveStepTarget(concierge.step);
      if (!target || !(e.target === target || target.contains(e.target))) return;
      if (e.target.tagName?.toLowerCase() === 'input' && isTextInput(e.target) && String(e.target.value || '').trim()) {
        scheduleAdvance(concierge.step.id);
      }
    }

    function onSubmit(e) {
      if (!autoEnabled || !concierge.step || ['stopped', 'complete'].includes(concierge.state)) return;
      const target = resolveStepTarget(concierge.step);
      if (!target) return;
      if (e.target === target || e.target.contains(target)) {
        scheduleAdvance(concierge.step.id);
      }
    }

    const observer = new MutationObserver(() => {
      if (!concierge.step) return;
      if (concierge.state === 'blocked') {
        const target = resolveStepTarget(concierge.step);
        if (isElementVisible(target)) {
          concierge.show();
        }
      } else if (concierge.state === 'showing' && concierge.target && !concierge.target.isConnected) {
        const target = resolveStepTarget(concierge.step);
        if (isElementVisible(target)) {
          concierge.show();
        }
      }
    });

    document.addEventListener('click', onClick, true);
    document.addEventListener('change', onChange, false);
    document.addEventListener('keydown', onKeyDown, false);
    document.addEventListener('submit', onSubmit, false);
    if (document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['hidden', 'style', 'class', 'open', 'aria-hidden']
      });
    }

    return {
      isEnabled: () => autoEnabled,
      setEnabled: value => { autoEnabled = Boolean(value); },
      destroy: () => {
        document.removeEventListener('click', onClick, true);
        document.removeEventListener('change', onChange, false);
        document.removeEventListener('keydown', onKeyDown, false);
        document.removeEventListener('submit', onSubmit, false);
        observer.disconnect();
      }
    };
  }

  /**
   * Mounts a Shadow-DOM floating tour control dock that never clashes with host app CSS.
   */
  function mountDock(concierge, { autoAdvance = true, position = 'bottom-right', startCollapsed = false } = {}) {
    const autoHook = bindAutoAdvance(concierge, { enabled: autoAdvance });
    const host = document.createElement('div');
    host.setAttribute('data-concierge-control', '');
    const posRule = position === 'bottom-left' ? 'left:16px;bottom:16px;' : 'right:16px;bottom:16px;';
    host.style.cssText = `position:fixed;${posRule}z-index:2147483646;font:14px/1.4 system-ui,sans-serif;`;
    const root = host.attachShadow({ mode: 'open' });

    root.innerHTML = `
      <style>
        :host { all: initial; font: 13px/1.4 system-ui, -apple-system, sans-serif; color: #172e36; }
        * { box-sizing: border-box; }
        .dock {
          background: #fffef8;
          border: 1px solid #b8c8c5;
          border-radius: 14px;
          box-shadow: 0 10px 32px rgba(16, 42, 59, 0.22);
          padding: 12px 14px;
          width: 310px;
          max-width: calc(100vw - 32px);
        }
        .dock.collapsed {
          width: auto;
          padding: 6px 10px;
          border-radius: 999px;
        }
        .head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 8px;
        }
        .dock.collapsed .head { margin-bottom: 0; }
        .dock.collapsed .body { display: none; }
        .title {
          font-weight: 700;
          font-size: 13px;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .badge {
          font-size: 11px;
          padding: 2px 7px;
          border-radius: 999px;
          background: #e8eeeb;
          color: #243b3d;
          font-weight: 600;
        }
        select {
          width: 100%;
          font: inherit;
          padding: 6px 8px;
          border: 1px solid #b8c8c5;
          border-radius: 8px;
          background: #fff;
          color: #172e36;
          margin-bottom: 8px;
        }
        .controls {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-bottom: 8px;
        }
        button {
          font: inherit;
          font-size: 12px;
          font-weight: 600;
          padding: 6px 10px;
          border-radius: 7px;
          border: 0;
          cursor: pointer;
          background: #193e3e;
          color: #fff;
        }
        button.secondary {
          background: #e8eeeb;
          color: #243b3d;
        }
        button.ghost {
          background: transparent;
          color: #52696a;
          padding: 2px 6px;
        }
        button:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .toggles {
          display: flex;
          gap: 12px;
          font-size: 12px;
          color: #52696a;
        }
        .toggles label {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          cursor: pointer;
        }
      </style>
      <section class="dock${startCollapsed ? ' collapsed' : ''}" data-concierge-control aria-label="Concierge tour controls">
        <div class="head" data-concierge-control>
          <span class="title" data-concierge-control>♟ Concierge <span class="badge" id="status" data-concierge-control>Ready</span></span>
          <button type="button" class="ghost" id="collapse" data-concierge-control title="Minimize or expand controls">${startCollapsed ? 'Expand' : '–'}</button>
        </div>
        <div class="body" data-concierge-control>
          <select id="trail-select" data-concierge-control aria-label="Select feature tutorial trail"></select>
          <select id="step-select" data-concierge-control aria-label="Walkthrough step position"></select>
          <div class="controls" data-concierge-control>
            <button type="button" id="start" data-concierge-control title="Start full walkthrough from step 1">▶ Start (1/M)</button>
            <button type="button" class="secondary" id="show" data-concierge-control>Show hint</button>
            <button type="button" class="secondary" id="next" data-concierge-control>Next →</button>
            <button type="button" class="secondary" id="stop" data-concierge-control>Stop</button>
          </div>
          <div class="toggles" data-concierge-control>
            <label data-concierge-control><input type="checkbox" id="dim" checked data-concierge-control> Dim page</label>
            <label data-concierge-control><input type="checkbox" id="auto" ${autoAdvance ? 'checked' : ''} data-concierge-control> Auto-advance</label>
          </div>
        </div>
      </section>
    `;

    const dockEl = root.querySelector('.dock');
    const selectEl = root.querySelector('#trail-select');
    const stepSelectEl = root.querySelector('#step-select');
    const statusEl = root.querySelector('#status');
    const collapseBtn = root.querySelector('#collapse');
    const startBtn = root.querySelector('#start');
    const showBtn = root.querySelector('#show');
    const nextBtn = root.querySelector('#next');
    const stopBtn = root.querySelector('#stop');
    const dimCheck = root.querySelector('#dim');
    const autoCheck = root.querySelector('#auto');

    function getSelectedTrailObj() {
      const trails = concierge.config?.trails || [];
      return trails.find(t => t.id === selectEl.value) || trails[0] || null;
    }

    function syncStepsDropdown() {
      const t = getSelectedTrailObj();
      const steps = t?.steps || [];
      stepSelectEl.replaceChildren(...steps.map((s, idx) => {
        const opt = document.createElement('option');
        opt.value = s.id;
        const targetLabel = s.label || (s.elementId ? `#${s.elementId}` : s.selector);
        opt.textContent = `Step ${idx + 1}/${steps.length}: ${targetLabel}`;
        return opt;
      }));
      stepSelectEl.disabled = !steps.length;
      startBtn.textContent = steps.length ? `▶ Start (1/${steps.length})` : '▶ Start';
      if (concierge.trail?.id === t?.id && concierge.step) {
        stepSelectEl.value = concierge.step.id;
      } else if (steps.length) {
        stepSelectEl.value = t.entry || steps[0].id;
      }
    }

    function syncTrails() {
      const trails = concierge.config?.trails || [];
      selectEl.replaceChildren(...trails.map(t => {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = `${t.name} (${t.steps?.length || 0} steps)`;
        return opt;
      }));
      startBtn.disabled = !trails.length;
      syncStepsDropdown();
    }

    function syncState() {
      const t = concierge.trail || getSelectedTrailObj();
      const total = t?.steps?.length || 0;
      const idx = t && concierge.step ? t.steps.findIndex(s => s.id === concierge.step.id) + 1 : 0;
      const stepBadge = idx > 0 ? ` (${idx}/${total})` : '';
      const labels = {
        stopped: 'Ready',
        showing: `Guiding${stepBadge}`,
        dismissed: `Dismissed${stepBadge}`,
        blocked: `Waiting${stepBadge}`,
        complete: 'Complete'
      };
      statusEl.textContent = labels[concierge.state] || concierge.state;
      if (concierge.trail && selectEl.value !== concierge.trail.id) {
        selectEl.value = concierge.trail.id;
        syncStepsDropdown();
      } else if (concierge.step) {
        stepSelectEl.value = concierge.step.id;
      }
      nextBtn.disabled = !concierge.step || ['stopped', 'complete'].includes(concierge.state) || concierge.step.next.length > 1;
      showBtn.disabled = concierge.state === 'complete' || !(concierge.config?.trails?.length);
      stopBtn.disabled = concierge.state === 'stopped';
    }

    collapseBtn.onclick = () => {
      const collapsed = dockEl.classList.toggle('collapsed');
      collapseBtn.textContent = collapsed ? 'Expand' : '–';
    };
    selectEl.onchange = () => {
      syncStepsDropdown();
    };
    stepSelectEl.onchange = () => {
      const t = getSelectedTrailObj();
      if (!t || !stepSelectEl.value) return;
      const targetIdx = t.steps.findIndex(s => s.id === stepSelectEl.value);
      if (targetIdx === -1) return;
      concierge.stop();
      concierge.trail = t;
      concierge.step = t.steps[targetIdx];
      concierge.history = t.steps.slice(0, targetIdx).map(s => s.id);
      concierge.show();
    };
    startBtn.onclick = () => {
      if (selectEl.value) concierge.start(selectEl.value);
    };
    showBtn.onclick = () => {
      if (!concierge.step && selectEl.value) concierge.start(selectEl.value);
      else concierge.show();
    };
    nextBtn.onclick = () => concierge.next();
    stopBtn.onclick = () => concierge.stop();
    dimCheck.onchange = () => concierge.setDim(dimCheck.checked);
    autoCheck.onchange = () => autoHook.setEnabled(autoCheck.checked);

    concierge.addEventListener('change', syncState);
    concierge.addEventListener('error', e => {
      statusEl.textContent = 'Target hidden';
      statusEl.title = e.detail?.message || '';
    });

    document.body.append(host);
    syncTrails();
    syncState();

    return {
      host,
      refreshTrails: syncTrails,
      autoHook,
      destroy: () => {
        autoHook.destroy();
        host.remove();
      }
    };
  }

  if (global.Concierge) {
    global.Concierge.bindAutoAdvance = bindAutoAdvance;
    global.Concierge.mountDock = mountDock;
  }
})(window);
