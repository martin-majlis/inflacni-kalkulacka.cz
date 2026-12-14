/**
 * Error and notice components (UC-12): design system classes only. A message belongs to the form
 * control named after its URL parameter and is linked to it by `aria-describedby`.
 */
import type { ErrorFix, ErrorMessage } from '../texts/errors';

type OnFix = (fix: ErrorFix) => void;

interface NoticeInput {
  readonly kind: 'info' | 'warning' | 'error';
  readonly title: string;
  readonly lines: readonly string[];
  readonly actions?: readonly HTMLElement[];
}

const TITLE_ERROR = 'Chyba';

function paragraph(className: string, text: string): HTMLParagraphElement {
  const node = document.createElement('p');
  node.className = className;
  node.textContent = text;
  return node;
}

/** `.notice`; errors are announced immediately (`alert`), the rest politely (`status`). */
function renderNotice({ kind, title, lines, actions = [] }: NoticeInput): HTMLElement {
  const notice = document.createElement('div');
  notice.className = `notice notice--${kind}`;
  notice.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  notice.append(
    paragraph('notice__title', title),
    ...lines.map((line) => paragraph('', line)),
    ...actions,
  );
  return notice;
}

function fixButton(fix: ErrorFix, onFix: OnFix): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn--secondary';
  button.textContent = fix.label;
  button.addEventListener('click', () => {
    onFix(fix);
  });
  return button;
}

/** Marks `control` as invalid and puts the message (with its fix button) next to it. */
function setFieldError(control: Element, message: ErrorMessage, onFix: OnFix): void {
  const id = `${control.id === '' ? message.field : control.id}-error`;
  const host = control.closest('.field') ?? control.parentElement;
  let error = host?.querySelector(`[id="${id}"]`);
  if (!error) {
    error = document.createElement('div');
    error.id = id;
    error.className = 'field__error';
    error.setAttribute('aria-live', 'polite');
    host?.append(error);
  }
  error.append(paragraph('', message.text));
  if (message.fix !== undefined) {
    error.append(fixButton(message.fix, onFix));
  }
  control.setAttribute('aria-invalid', 'true');
  const tokens = control.getAttribute('aria-describedby')?.split(' ') ?? [];
  const described = new Set([...tokens, id]);
  control.setAttribute('aria-describedby', [...described].join(' '));
}

/**
 * Shows every message at the control of `root` named after its field; a message without such a
 * control becomes a notice at the start of `root`. `root` is expected to be freshly rendered.
 */
function showErrors(root: Element, messages: readonly ErrorMessage[], onFix: OnFix): void {
  const notices: HTMLElement[] = [];
  for (const message of messages) {
    const control = root.querySelector(`[name="${message.field}"]`);
    if (control === null) {
      const actions = message.fix === undefined ? [] : [fixButton(message.fix, onFix)];
      notices.push(
        renderNotice({ kind: 'error', title: TITLE_ERROR, lines: [message.text], actions }),
      );
    } else {
      setFieldError(control, message, onFix);
    }
  }
  root.prepend(...notices);
}

export { renderNotice, showErrors };
export type { OnFix };
