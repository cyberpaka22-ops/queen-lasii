# 𝒁𝒂𝒓𝒂 𝑴𝒅 — Firebase WhatsApp Bot Base

**Developer:** 𝑺!𝒓𝒊𝒎𝒂𝒕𝒉 🧊

This project includes the WhatsApp pairing website, multi-session bot core, Firebase Realtime Database integration, admin/settings pages, a reusable document-card sender, and the Zara AI assistant.

## Setup

1. Open `config.js` and verify `FIREBASE_URL`, `OWNER_NUMBER`, `BOT_NAME`, `BOT_FOOTER`, `PREFIX`, and `RCD_IMAGE_PATH`.
2. Add your deployment secrets as environment variables. See `.env.example`.
3. Use Node.js 20 or newer.
4. Run `npm install`.
5. Start the bot with `npm start` (or use `npm run pair` for the pairing server entry point).

Keep Firebase credentials and admin secrets private. Do not use public read/write database rules. Use persistent storage for session data if your hosting provider has an ephemeral filesystem.

## Plugins

Put command plugin `.js` files inside `plugins/`. The current plugin interface is:

```js
module.exports = {
  name: 'example',
  alias: ['ex'],
  category: 'tools',
  async execute(sock, msg, args, text, ctx) {
    await sock.sendMessage(ctx.from, { text: 'Hello from Zara Md!' }, { quoted: msg });
  }
};
```

Restart the service after adding or changing plugin files. The existing core converts eligible text-only command replies into Zara Md PDF cards automatically.

## Reusable NexaCard-style helper

The reusable helper is `lib/NexaCard.js`. From a plugin, import it with:

```js
const NexaCard = require('../lib/NexaCard');
```

Then, inside `execute(sock, msg, args, text, ctx)`, call:

```js
await NexaCard.sendCard(sock, ctx.from, 'Your message here', {
  quoted: msg,
  title: 'TOOLS',
  category: 'tool',
  config: ctx.config
});
```

The helper uses a genuine one-page PDF, the configured bot-logo thumbnail, and the actual quoted message. It does not spoof contact cards or file-size/page-count metadata. If card upload fails, Zara AI falls back to a normal WhatsApp text reply.

## Zara AI

- Send `Zara <message>` in a private chat or group to talk to Zara AI.
- Send `Zara` alone to prompt it to listen.
- AI responses, help notices, settings results, and confirmation notices use the branded Zara PDF card.
- Replies are formatted for WhatsApp readability with short paragraphs, bold headings, bullet points, and restrained emoji use.
- Owner-only management actions: list plugins, enable/disable plugin files, and change supported settings.
- Group messages drafted by the AI require owner confirmation with `.aiconfirm yes`; cancel with `.aicancel`.
- Configure `ZARA_AI_API` in the host environment to override the API endpoint. The default third-party endpoint is provided as-is and has not been independently verified.

The default footer is `© 𝑺!𝒓𝒊𝒎𝒂𝒕𝒉 🧊`.


## Zara AI — Public access

- Zara AI chat is available to **all WhatsApp users** in private chats and groups. Send a message beginning with `Zara`, for example `Zara ආයුබෝවන්`.
- Normal AI replies do not require the sender to be the bot owner.
- Owner-only controls remain protected: changing bot settings, listing/enabling/disabling plugins, and asking Zara to send a group announcement.
- The default bot mode in `settings.json` is `public`, so normal bot commands are also not blocked by private mode.
- Keep the owner number and API credentials private.


## Zara chat message theme

Outgoing bot text replies and media captions use the shared theme:

`𝒁𝒂𝒓𝒂 𝑴𝒅 • <Title>`

The configured `BOT_FOOTER` is appended as a quote-style footer. Plugin command replies use the command title when available; other automated replies use a general Message title. Status/newsletter destinations are excluded.
