// Styleguide only (vite build --mode styleguide). Not part of the production bundle.
import '../styles/index.css';
import './styleguide.css';

const TOKENS = [
  'bg',
  'surface',
  'sunken',
  'border',
  'border-strong',
  'text',
  'text-muted',
  'accent',
  'accent-hover',
  'accent-soft',
  'ok',
  'warning',
  'error',
  'info',
  'nominal',
  'real',
  'forecast',
];
const CHARTS = ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'chart-6'];

function chip(name: string, variable: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'sg-chip';
  const swatch = document.createElement('span');
  swatch.className = 'sg-chip__swatch';
  swatch.style.background = `var(${variable})`;
  const label = document.createElement('span');
  label.textContent = name;
  el.append(swatch, label);
  return el;
}

const chips = document.querySelector('#chips');
for (const t of TOKENS) {
  chips?.append(chip(`--color-${t}`, `--color-${t}`));
}
for (const c of CHARTS) {
  chips?.append(chip(`--${c}`, `--${c}`));
}

const root = document.documentElement;
for (const input of document.querySelectorAll<HTMLInputElement>('input[name="theme"]')) {
  input.addEventListener('change', () => {
    if (input.value === 'auto') {
      delete root.dataset.theme;
    } else {
      root.dataset.theme = input.value;
    }
  });
}
