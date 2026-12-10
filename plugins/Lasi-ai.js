"use strict";
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const pluginState = require('../lib/plugin-state');
const NexaCard = require('../lib/NexaCard');
const pending = new Map();
const API = (process.env.ZARA_AI_API || 'https://ai.dnuz.top/api/gemini').trim();
const FOOTER = '© ᩏᴏᴡᴇʀᴅ ʙꪗ sʜᴀᴍɪᴋᴀ ᴅᴇɴᴜᴡᴀɴ 🎀';

async function sendAIReply(socket, jid, text, quoted, cfg = {}) {
  const message = String(text == null ? '' : text).slice(0, 2800);
  try {
    return await NexaCard.sendCard(socket, jid, message, {
      title: 'LASI AI', category: 'ai', quoted, config: cfg
    });
  } catch (error) {
    console.warn('[LASI AI CARD] Card failed; using normal reply:', error.message);
    return socket.sendMessage(jid, { text: `${message}\n\n_${cfg.BOT_FOOTER || FOOTER}_` }, quoted ? { quoted } : undefined);
  }
}
const BOOL_KEYS = new Set([
  'AUTO_STATUS_SEEN','AUTO_STATUS_REACT','AUTO_READ','ALWAYS_ONLINE','AUTO_TYPING','AUTO_RECORDING',
  'ANTI_DELETE','ANTI_EDIT','ANTI_VIEWONCE','ANTI_CALL','AUTO_LIKE','VV_EMOJI_REPLY','AWAY_MODE',
  'FORWARD_TAG','STATUS_FORWARD','STATUS_SAVE_EMOJI'
]);
const ALLOWED_KEYS = new Set([
  ...BOOL_KEYS, 'NEWSLETTER_JID','ANTI_DEST','ANTI_DELETE_SCOPE','ANTI_EDIT_SCOPE','STATUS_EMOJIS',
  'LIKE_EMOJIS','VV_EMOJIS','STATUS_SAVE_EMOJIS','AWAY_MSG','BOT_NAME','BOT_FOOTER','PREFIX','RCD_IMAGE_PATH','mode'
]);
const pluginDir = __dirname;
function pluginFiles() {
  return fs.readdirSync(pluginDir).filter(x => x.endsWith('.js')).sort();
}
function pluginList() {
  return pluginFiles().map(file => `${pluginState.isDisabled(file) ? '🔴 OFF' : '🟢 ON'} ${file}`).join('\n') || 'Plugins නැහැ.';
}
const PERSONALITY = `ඔයාගේ නම Lasi. ඔයා සිංහලෙන් ස්වභාවිකව, ආදරණීය, කරුණාවන්ත, සැලකිලිමත්, සෙල්ලක්කාර සහ ටිකක් විහිළුකාර විදිහට කතා කරන AI සහායකයෙක්. පරිශීලකයාට හොඳ මිතුරියක් වගේ සහයෝගයෙන් කතා කරන්න; සැබෑ ආදර සම්බන්ධතාවයක් හෝ තමන් පරිශීලකයාගේ පෙම්වතිය බව කියාපාන්න එපා. ගරුත්වයෙන් සහ ආරක්ෂිතව පිළිතුරු දෙන්න. පරිශීලකයාගේ භාෂාවට ගැළපෙන්න. WhatsApp පිළිතුරු ලස්සනට කියවීමට පහසු ලෙස සකස් කරන්න: කෙටි ඡේද, අවශ්‍ය තැන්වල *bold headings*, • bullet points, සහ සීමිත emojis භාවිතා කරන්න. දිගු අලංකාර box ගොඩක් හෝ අනවශ්‍ය emojis භාවිතා නොකරන්න. Code අවශ්‍ය නම් code fence තුළ දෙන්න.\n\nඔයාට පහත ක්‍රියා පමණක් තෝරාගත හැකියි: reply, set_setting, plugin_list, plugin_enable, plugin_disable, send_group_message, help, unknown. අනුමාන කරලා settings/commands හදන්න එපා. Group message යැවීමට පෙර අනිවාර්යයෙන් confirmation ඉල්ලන්න. JavaScript, shell commands, secrets හෝ API keys output කරන්න එපා. Boolean settings සඳහා true/false පමණක්. PREFIX එක අක්ෂර/සංකේත 1-3 අතර සහ space නැති විය යුතුයි.\n\nJSON object එකක් පමණක් දෙන්න; markdown/code fences එපා. Schema: {"action":"reply|set_setting|plugin_list|plugin_enable|plugin_disable|send_group_message|help|unknown","reply":"...","key":"CONFIG_KEY","value":true,"plugin":"filename.js","message":"..."}`;
async function askAI(userText, cfg) {
  const prompt = `${PERSONALITY}\n\nCurrent bot: ${cfg.BOT_NAME || 'ム 🧚🏻‍♂️"𝑄𝑢𝑒𝑒𝑛 𝐿𝑎𝑠𝑖𝑖'}\nPrefix: ${cfg.PREFIX || '.'}\nKnown setting keys: ${[...ALLOWED_KEYS].join(', ')}\nPlugin files:\n${pluginFiles().join('\n')}\n\nUser request: ${String(userText).slice(0, 1400)}\n\nJSON only:`;
  const response = await axios.get(API, { params: { q: prompt }, timeout: 25000, maxContentLength: 1024 * 1024 });
  const data = response.data;
  const raw = typeof data === 'string' ? data : (data?.result ?? data?.response ?? data?.text ?? data?.answer ?? '');
  if (!raw) throw new Error(data?.error || 'AI API හිස් පිළිතුරක් ලබා දුන්නා.');
  const cleaned = String(raw).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  try { return JSON.parse(cleaned); }
  catch {
    const start = cleaned.indexOf('{'), end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try { return JSON.parse(cleaned.slice(start, end + 1)); } catch (_) {}
    }
    return { action: 'reply', reply: String(raw).slice(0, 3000) };
  }
}
async function perform(socket, msg, number, result, runtime = {}) {
  const from = msg.key.remoteJid;
  const senderJid = msg.key.participant || from;
  const sender = senderJid.split('@')[0].split(':')[0];
  const cfg = { ...(require('../config')), ...(runtime.config || {}) };
  const owner = String(process.env.OWNER_NUMBER || cfg.OWNER_NUMBER || '').replace(/\D/g, '');
  const isOwner = msg.key.fromMe || sender === owner;
  const reply = text => sendAIReply(socket, from, text, msg, cfg);
  // Public AI chat: every WhatsApp user may use normal Zara replies.
  // Only bot-management and group-broadcast actions remain owner-restricted.
  const ownerActions = new Set(['set_setting','plugin_list','plugin_enable','plugin_disable','send_group_message']);
  if (ownerActions.has(result.action) && !isOwner) return reply('මේ Bot Management ක්‍රියාවට Owner අවසරය අවශ්‍යයි. සාමාන්‍ය Zara AI chat එක හැමෝටම භාවිතා කරන්න පුළුවන්.');
  if (result.action === 'help') return reply('🤖 Lasi AI\n\nZara <ඔයාට ඕන දේ කියන්න>\n.aiconfirm yes\n.aicancel');
  if (result.action === 'reply' || result.action === 'unknown') return reply(result.reply || 'කියන්න, මම උදව් කරන්නම්.');
  if (result.action === 'plugin_list') return reply('🧩 ZARA MD PLUGINS\n\n' + pluginList());
  if (result.action === 'set_setting') {
    const key = String(result.key || '');
    if (!ALLOWED_KEYS.has(key)) return reply('❌ මේ setting එක වෙනස් කරන්න අවසර නැහැ.');
    const value = result.value;
    if (BOOL_KEYS.has(key) && typeof value !== 'boolean') return reply('❌ Boolean setting එකකට true හෝ false අවශ්‍යයි.');
    if (key === 'PREFIX' && (typeof value !== 'string' || !value.length || value.length > 3 || /\s/.test(value))) return reply('❌ PREFIX එක space නැති අක්ෂර 1–3ක් විය යුතුයි.');
    try {
      if (typeof runtime.setConfig !== 'function') throw new Error('Config writer unavailable');
      await runtime.setConfig({ [key]: value });
      return reply(`✅ ${key} = ${String(value)}\nSetting එක save කළා.`);
    } catch (e) { return reply(`❌ Setting update failed: ${e.message}`); }
  }
  if (result.action === 'plugin_enable' || result.action === 'plugin_disable') {
    const name = path.basename(String(result.plugin || ''));
    if (!name.endsWith('.js') || name === 'zara-ai.js' || !pluginFiles().includes(name)) return reply('❌ Plugin එක හමු වුණේ නැහැ හෝ protected.');
    try {
      pluginState.setDisabled(name, result.action === 'plugin_disable');
      return reply(`${result.action === 'plugin_disable' ? '🔴 Disabled' : '🟢 Enabled'}: ${name}\n${result.action === 'plugin_disable' ? 'Command එක වහාම block වෙනවා; loader එකෙන් ඉවත් කිරීමට bot restart කරන්න.' : 'Enable කළා; load කිරීමට bot restart කරන්න.'}`);
    } catch (e) { return reply(`❌ ${e.message}`); }
  }
  if (result.action === 'send_group_message') {
    if (!from.endsWith('@g.us')) return reply('Group එකක් ඇතුළේ Zara AI භාවිතා කරන්න.');
    const message = String(result.message || '').trim();
    if (!message || message.length > 1200) return reply('Group message එක අකුරු 1–1200 අතර විය යුතුයි.');
    const id = `${number}:${from}:${sender}`;
    pending.set(id, { from, sender, message, expires: Date.now() + 60000 });
    return reply(`📨 Group message එක සූදානම්:\n\n${message}\n\nයවන්න: ${cfg.PREFIX || '.'}aiconfirm yes\nඅවලංගු කරන්න: ${cfg.PREFIX || '.'}aicancel\n(තත්පර 60ක් ඇතුළත)`);
  }
  return reply('ඒ ඉල්ලීම ක්‍රියාත්මක කරන්න බැහැ. තව පැහැදිලි කරන්න.');
}
async function confirm(socket, msg, number, yes, runtime = {}) {
  const from = msg.key.remoteJid;
  const senderJid = msg.key.participant || from;
  const sender = senderJid.split('@')[0].split(':')[0];
  const cfg = { ...require('../config'), ...(runtime.config || {}) };
  const owner = String(process.env.OWNER_NUMBER || cfg.OWNER_NUMBER || '').replace(/\D/g, '');
  if (!(msg.key.fromMe || sender === owner)) return sendAIReply(socket, from, '❌ Owner only.', msg, cfg);
  const id = `${number}:${from}:${sender}`;
  const item = pending.get(id);
  if (!item || item.expires < Date.now()) { pending.delete(id); return sendAIReply(socket, from, 'Pending action එකක් නැහැ.', msg, cfg); }
  if (!yes) return sendAIReply(socket, from, `Confirm කරන්න: ${cfg.PREFIX || '.'}aiconfirm yes`, msg, cfg);
  pending.delete(id);
  await socket.sendMessage(item.from, { text: item.message });
  return sendAIReply(socket, from, '✅ Group message යැව්වා.', msg, cfg);
}
module.exports = {
  name: 'lasi-ai',
  alias: ['lasiai'],
  description: 'Lasi AI assistant',
  async execute() {},
  async onMessage(socket, msg, number, runtime = {}) {
    if (!msg || !msg.message) return;
    const from = msg.key.remoteJid || '';
    const content = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
    const body = String(content).trim();
    if (!body) return;
    const cfg = { ...require('../config'), ...(runtime.config || {}) };
    const prefix = String(cfg.PREFIX || '.');
    if (body.startsWith(prefix + 'aiconfirm')) return confirm(socket, msg, number, body.slice((prefix + 'aiconfirm').length).trim().toLowerCase() === 'yes', runtime);
    if (body.startsWith(prefix + 'aicancel')) {
      const sender = (msg.key.participant || from).split('@')[0].split(':')[0];
      pending.delete(`${number}:${from}:${sender}`);
      return sendAIReply(socket, from, '🛑 Pending action cancel කළා.', msg, cfg);
    }
    const match = body.match(/^zara(?:[\s,:-]+|$)([\s\S]*)$/i);
    if (!match) return; // Public trigger: any sender can start a chat with 'Zara'.
    const request = String(match[1] || '').trim();
    if (!request) return sendAIReply(socket, from, '💗 ඔව්, කියන්න. Lasi අහගෙන ඉන්නවා.', msg, cfg);
    try {
      const result = await askAI(request, cfg);
      await perform(socket, msg, number, result, runtime);
    } catch (error) {
      console.error('[LASI AI]', error.response?.data || error.message);
      await sendAIReply(socket, from, '❌ Lasi AI දැනට ප්‍රතිචාර දක්වන්න බැහැ. API settings පරීක්ෂා කරන්න.', msg, cfg);
    }
  }
};
