"use strict";
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, 'disabled-plugins.json');
function read() {
  try { const value = JSON.parse(fs.readFileSync(FILE, 'utf8')); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function write(items) {
  const temp = FILE + '.tmp';
  fs.writeFileSync(temp, JSON.stringify([...new Set(items)].sort(), null, 2));
  fs.renameSync(temp, FILE);
}
module.exports = {
  listDisabled: () => read(),
  isDisabled: file => read().includes(path.basename(String(file))),
  setDisabled(file, disabled) {
    const name = path.basename(String(file));
    if (!name.endsWith('.js') || name === 'zara-ai.js') throw new Error('This plugin cannot be changed.');
    const items = read().filter(x => x !== name);
    if (disabled) items.push(name);
    write(items);
  }
};
