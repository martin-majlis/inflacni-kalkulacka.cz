/** The static DOM of the table of "amounts by year": rows, buttons and the box to paste into. */
import { element } from './dom';

const HINT =
  'Sloupce rok a částka z Excelu nebo Tabulek Google, případně řádky ve tvaru rok;hodnota.';

function button(label: string, className = 'btn btn--secondary'): HTMLButtonElement {
  const node = element('button', className, label);
  node.type = 'button';
  return node;
}

function pasteBox() {
  const paste = element('textarea', 'input multi-paste__text num');
  paste.name = 'paste';
  paste.id = 'multi-paste';
  paste.rows = 3;
  paste.placeholder = '2000;1000\n2001;1 200,50';
  const label = element('label', 'field__label', 'Vložit ze schránky');
  label.htmlFor = paste.id;
  const hint = element('p', 'field__hint', HINT);
  hint.id = 'multi-paste-hint';
  paste.setAttribute('aria-describedby', hint.id);
  const box = element('div', 'field');
  box.append(label, paste, hint);
  return { box, paste };
}

function createParts() {
  const head = element('div', 'multi-rows__head');
  head.setAttribute('aria-hidden', 'true');
  head.append(element('span', '', 'Rok'), element('span', '', 'Částka (Kč)'));
  const list = element('ol', 'multi-rows');
  const add = button('Přidat řádek');
  const clear = button('Smazat vše', 'btn btn--text');
  const actions = element('div', 'multi-actions');
  actions.append(add, clear);
  const { box, paste } = pasteBox();
  const editor = element('div', 'stack');
  editor.append(head, list, actions, box);
  const status = element('p', 'multi-table-status');
  status.setAttribute('role', 'status');
  const root = element('div', 'multi-editor stack');
  root.append(editor, status);
  /** "Smazat vše" stays: it is the way out of a list too long for the table. */
  const rowsOnly = [head, list, add, box];
  return { root, list, add, clear, paste, status, rowsOnly };
}

export { createParts };
