(function (root) {
  'use strict';

  var editableSelector = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]),textarea';
  var editingInput = null;

  function isTextInput(element) { return !!(element && element.matches && element.matches(editableSelector)); }
  function isEditing(element) { return isTextInput(element) && element.dataset.remoteEditing === 'true'; }
  function beginEdit(element) {
    if (!isTextInput(element)) return false;
    if (editingInput && editingInput !== element) endEdit(editingInput, false);
    editingInput = element;
    element.dataset.remoteEditing = 'true';
    element.readOnly = false;
    // Inputs are focused while read-only during navigation. Force a fresh
    // focus transition after enabling editing so TV/browser input methods
    // notice the editable state. A synthetic click is not trusted by several
    // TV keyboards and can leave the field looking active but unable to type.
    try { element.blur(); } catch (_) {}
    element.focus();
    return true;
  }
  function endEdit(element, restoreFocus) {
    if (!isTextInput(element)) return false;
    if (editingInput === element) editingInput = null;
    element.dataset.remoteEditing = 'false';
    element.readOnly = true;
    if (restoreFocus !== false) element.focus();
    return true;
  }
  function moveFromInput(element, direction) {
    var container = element && element.closest && (element.closest('.settings-pane:not(.hidden)') || element.closest('.modal:not(.hidden)') || element.closest('.workspace'));
    return moveFocus(container || document.body, direction);
  }
  var choiceTarget = null;
  function openChoice(target, options, title, onSelect) {
    choiceTarget = target;
    var list = document.getElementById('choice-list');
    list.innerHTML = '';
    var choices = options || Array.prototype.map.call(target.options || [], function (option) { return { value:option.value, label:option.textContent }; });
    var currentValue = target.tagName === 'SELECT' ? target.value : target.dataset.value;
    document.getElementById('choice-title').textContent = title || (root.teledenizioTranslate ? root.teledenizioTranslate('selectValue') : 'Select');
    choices.forEach(function (option) {
      var button = document.createElement('button');
      button.type = 'button'; button.className = 'choice-item' + (option.value === currentValue ? ' selected' : ''); button.textContent = option.label; button.dataset.value = option.value;
      button.addEventListener('click', function () {
        if (target.tagName === 'SELECT') target.value = option.value;
        else { target.dataset.value = option.value; target.innerHTML = option.label + ' <span>›</span>'; }
        if (typeof onSelect === 'function') onSelect(option);
        closeChoice();
      });
      list.appendChild(button);
    });
    document.getElementById('choice-modal').classList.remove('hidden');
    var selected = list.querySelector('.selected') || list.firstElementChild;
    if (selected) selected.focus();
  }
  function closeChoice() {
    var target = choiceTarget;
    document.getElementById('choice-modal').classList.add('hidden'); choiceTarget = null;
    if (target) setTimeout(function () { target.focus(); }, 0);
  }
  function handleChoiceKey(event, exitKey) {
    if (document.getElementById('choice-modal').classList.contains('hidden')) return false;
    var buttons = Array.prototype.slice.call(document.querySelectorAll('.choice-item'));
    var index = buttons.indexOf(document.activeElement);
    if (exitKey) closeChoice();
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      var next = index + (event.key === 'ArrowDown' ? 1 : -1);
      if (next >= 0 && next < buttons.length) buttons[next].focus();
    } else if (event.key === 'Enter' && index >= 0) document.activeElement.click();
    else return false;
    event.preventDefault(); return true;
  }
  function initializeInputs(doc) {
    Array.prototype.forEach.call(doc.querySelectorAll(editableSelector), function (element) {
      element.readOnly = true;
      element.dataset.remoteEditing = 'false';
      element.addEventListener('click', function () { if (element.readOnly) beginEdit(element); });
    });
    doc.addEventListener('focusin', function (event) { if (editingInput && event.target !== editingInput) endEdit(editingInput, false); });
  }

  function moveFocus(container, direction) {
    var active = document.activeElement;
    if (!active || !container || !container.contains(active)) return false;

    var origin = active.getBoundingClientRect();
    var originX = origin.left + origin.width / 2;
    var originY = origin.top + origin.height / 2;
    var controls = Array.prototype.slice.call(container.querySelectorAll('button,input,select,textarea,[tabindex]'));
    var nearest = null;
    var nearestScore = Infinity;

    controls.forEach(function (control) {
      if (control === active || control.disabled || control.tabIndex < 0 || control.closest('.hidden')) return;
      if (!control.getClientRects().length) return;
      var style = window.getComputedStyle(control);
      if (style.visibility === 'hidden' || style.display === 'none') return;

      var rect = control.getBoundingClientRect();
      var dx = rect.left + rect.width / 2 - originX;
      var dy = rect.top + rect.height / 2 - originY;
      var primary = direction === 'ArrowRight' ? dx : direction === 'ArrowLeft' ? -dx : direction === 'ArrowDown' ? dy : -dy;
      if (primary <= 6) return;

      var perpendicular = direction === 'ArrowLeft' || direction === 'ArrowRight' ? Math.abs(dy) : Math.abs(dx);
      var score = primary + perpendicular * 1.7;
      if (score < nearestScore) { nearestScore = score; nearest = control; }
    });

    if (!nearest) return false;
    nearest.focus();
    return true;
  }

  function moveFocusInOrder(container, direction) {
    if (direction !== 'ArrowUp' && direction !== 'ArrowDown') return false;
    var active = document.activeElement;
    if (!active || !container || !container.contains(active)) return false;
    var controls = Array.prototype.slice.call(container.querySelectorAll('button,input,select,textarea,[tabindex]')).filter(function (control) {
      if (control.disabled || control.hidden || control.type === 'hidden' || control.tabIndex < 0 || (control.closest && control.closest('.hidden'))) return false;
      return !control.getClientRects || control.getClientRects().length > 0;
    });
    var index = controls.indexOf(active), next = index + (direction === 'ArrowDown' ? 1 : -1);
    if (index < 0 || next < 0 || next >= controls.length) return false;
    controls[next].focus();
    return true;
  }

  root.TeledenizioRemoteControls = { moveFocus:moveFocus, moveFocusInOrder:moveFocusInOrder, moveFromInput:moveFromInput, initializeInputs:initializeInputs, isTextInput:isTextInput, isEditing:isEditing, beginEdit:beginEdit, endEdit:endEdit, openChoice:openChoice, closeChoice:closeChoice, handleChoiceKey:handleChoiceKey };
})(window);
