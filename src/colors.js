'use strict';

// Sifir bagimlilikli ANSI renk/stil yardimcilari. Renk, TTY yoksa veya
// NO_COLOR ayarliysa ya da --no-color verildiyse kapatilir.

let enabled = process.stdout.isTTY && !process.env.NO_COLOR;

function setEnabled(v) { enabled = !!v; }

function sgr(open, close) {
  return (s) => (enabled ? `\x1b[${open}m${s}\x1b[${close}m` : String(s));
}

const c = {
  reset: '\x1b[0m',
  bold: sgr(1, 22),
  dim: sgr(2, 22),
  italic: sgr(3, 23),
  underline: sgr(4, 24),
  red: sgr(31, 39),
  green: sgr(32, 39),
  yellow: sgr(33, 39),
  blue: sgr(34, 39),
  magenta: sgr(35, 39),
  cyan: sgr(36, 39),
  gray: sgr(90, 39),
  brightRed: sgr(91, 39),
  brightGreen: sgr(92, 39),
  brightYellow: sgr(93, 39),
  brightCyan: sgr(96, 39),
  white: sgr(97, 39),
};

// Gorunur (renk kodlari haric) genislik — kutu hizalama icin.
function visibleLength(s) {
  return String(s).replace(/\x1b\[[0-9;]*m/g, '').length;
}

module.exports = { colors: c, setEnabled, visibleLength, isEnabled: () => enabled };
