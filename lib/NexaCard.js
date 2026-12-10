'use strict';

// Zara Md reusable WhatsApp document-card sender.
// Uses a real one-page PDF and the real quoted message; no fabricated vCard or file metadata.
const axios = require('axios');
const {
  prepareWAMessageMedia,
  generateWAMessageFromContent
} = require('@whiskeysockets/baileys');

const FOOTER_DEFAULT = '© ᩏᴏᴡᴇʀᴅ ʙꪗ sʜᴀᴍɪᴋᴀ ᴅᴇɴᴜᴡᴀɴ 🎀';
const DOC_NAME = 'ム 🧚🏻‍♂️"𝑄𝑢𝑒𝑒𝑛 𝐿𝑎𝑠𝑖𝑖';
const MAX_CAPTION = 3000;
const mediaCache = new WeakMap();

function pdfEscape(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function makePdf(botName, footer) {
  const safeName = 'Zara Md';
  const stream = `BT /F1 20 Tf 36 145 Td (${pdfEscape(safeName)}) Tj 0 -28 Td /F1 10 Tf (WhatsApp Message Card) Tj 0 -22 Td (Sirimath Dev) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, 'utf8');
}

function iconFor(category) {
  const value = String(category || '').toLowerCase();
  const icons = [
    ['owner', '🛡️'], ['group', '👥'], ['download', '📥'], ['search', '🔎'],
    ['ai', '🤖'], ['logo', '🎨'], ['sticker', '🎭'], ['convert', '🔄'],
    ['image', '🖼️'], ['tool', '🧰'], ['fun', '🎉'], ['setting', '⚙️'],
    ['system', '🖥️'], ['main', '📂']
  ];
  const found = icons.find(([key]) => value.includes(key));
  return found ? found[1] : '✨';
}

function fancyTitle(value) {
  const map = { A:'𝑨',B:'𝑩',C:'𝑪',D:'𝑫',E:'𝑬',F:'𝑭',G:'𝑮',H:'𝑯',I:'𝑰',J:'𝑱',K:'𝑲',L:'𝑳',M:'𝑴',N:'𝑵',O:'𝑶',P:'𝑷',Q:'𝑸',R:'𝑹',S:'𝑺',T:'𝑻',U:'𝑼',V:'𝑽',W:'𝑾',X:'𝑿',Y:'𝒀',Z:'𝒁' };
  return String(value || 'Message').replace(/[A-Z]/gi, ch => map[ch.toUpperCase()] || ch);
}

function formatText(text, options = {}) {
  const footer = String(options.footer || FOOTER_DEFAULT);
  const title = fancyTitle(options.title || 'Message');
  let body = String(text == null ? '' : text).trim().slice(0, MAX_CAPTION - footer.length - 100);
  if (!body) body = 'Lasi xmd';
  if (!/𝑸𝒖𝒆𝒆𝒏\s+𝑳𝒂𝒔𝒊\s*•/i.test(body) && !/^\s*[╭┏╔]/.test(body)) {
    body = `𝑸𝒖𝒆𝒆𝒏 𝑳𝒂𝒔𝒊 • ${title}\n\n${body}`;
  }
  if (!body.includes(footer)) body += `\n\n> ${footer}`;
  return body.slice(0, MAX_CAPTION);
}

async function getMedia(socket, options = {}) {
  const cached = mediaCache.get(socket);
  if (cached && Date.now() < cached.until) return cached.documentMessage;
  const cfg = options.config || {};
  let thumbnail;
  const imageUrl = cfg.RCD_IMAGE_PATH || options.imageUrl;
  if (imageUrl) {
    try {
      const response = await axios.get(imageUrl, {
        responseType: 'arraybuffer', timeout: 12000,
        maxContentLength: 2 * 1024 * 1024,
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      thumbnail = Buffer.from(response.data);
    } catch (error) {
      console.warn('[LASI CARD] Logo thumbnail unavailable:', error.message);
    }
  }
  const botName = cfg.BOT_NAME || 'ム 🧚🏻‍♂️"𝑄𝑢𝑒𝑒𝑛 𝐿𝑎𝑠𝑖𝑖';
  const footer = cfg.BOT_FOOTER || FOOTER_DEFAULT;
  const uploaded = await prepareWAMessageMedia(
    { document: makePdf(botName, footer), mimetype: 'application/pdf', fileName: DOC_NAME },
    { upload: socket.waUploadToServer }
  );
  const documentMessage = { ...uploaded.documentMessage };
  documentMessage.mimetype = 'application/pdf';
  documentMessage.fileName = DOC_NAME;
  documentMessage.title = botName;
  documentMessage.pageCount = 1;
  if (thumbnail) documentMessage.jpegThumbnail = thumbnail;
  mediaCache.set(socket, { documentMessage, until: Date.now() + 30 * 60 * 1000 });
  return documentMessage;
}

async function sendCard(socket, jid, text, options = {}) {
  if (!socket || typeof socket.relayMessage !== 'function') throw new Error('WhatsApp socket is not ready');
  const cfg = options.config || {};
  const documentMessage = await getMedia(socket, options);
  const doc = {
    ...documentMessage,
    caption: formatText(text, {
      title: options.title || 'MESSAGE',
      category: options.category || 'main',
      footer: cfg.BOT_FOOTER || FOOTER_DEFAULT
    })
  };
  const generated = generateWAMessageFromContent(
    jid,
    { documentMessage: doc },
    {
      userJid: socket.user && socket.user.id,
      ...(options.quoted ? { quoted: options.quoted } : {})
    }
  );
  await socket.relayMessage(jid, generated.message, { messageId: generated.key.id });
  return generated;
}

module.exports = { sendCard, formatText, makePdf, FOOTER_DEFAULT };
