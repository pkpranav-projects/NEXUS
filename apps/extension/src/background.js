const ext = globalThis.browser ?? globalThis.chrome;

const MENU_PAGE = "nexus-save-page";
const MENU_LINK = "nexus-save-link";
const MENU_SELECTION = "nexus-save-selection";

function makeIdempotencyKey(url, note) {
  return `ext_${Date.now()}_${Math.random().toString(36).slice(2, 10)}_${url.length}_${(note ?? "").length}`;
}

async function getConfig() {
  const data = await ext.storage.local.get(["serverUrl", "apiToken", "offlineQueue"]);
  return {
    serverUrl: (data.serverUrl || "http://localhost:3000").replace(/\/+$/, ""),
    apiToken: data.apiToken || "",
    offlineQueue: Array.isArray(data.offlineQueue) ? data.offlineQueue : [],
  };
}

async function enqueueCapture(payload) {
  const cfg = await getConfig();
  const queue = [...cfg.offlineQueue, payload].slice(-100);
  await ext.storage.local.set({ offlineQueue: queue });
  await flushQueue();
}

async function flushQueue() {
  const cfg = await getConfig();
  if (!cfg.apiToken || cfg.offlineQueue.length === 0) return { flushed: 0, remaining: cfg.offlineQueue.length };

  const remaining = [];
  let flushed = 0;

  for (const item of cfg.offlineQueue) {
    try {
      const res = await fetch(`${cfg.serverUrl}/api/v1/items`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiToken}`,
        },
        body: JSON.stringify(item),
      });
      if (res.ok) {
        flushed += 1;
      } else if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        // Non-retriable client error: drop to avoid blocking queue forever
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  await ext.storage.local.set({ offlineQueue: remaining });
  return { flushed, remaining: remaining.length };
}

async function extractTabMeta(tabId) {
  try {
    const results = await ext.scripting.executeScript({
      target: { tabId },
      func: () => {
        const meta = (sel) => document.querySelector(sel)?.getAttribute("content")?.trim() || undefined;
        return {
          title: document.title?.trim() || undefined,
          description: meta('meta[property="og:description"]') || meta('meta[name="description"]'),
          imageUrl: meta('meta[property="og:image"]'),
          author: meta('meta[name="author"]'),
        };
      },
    });
    return results?.[0]?.result ?? {};
  } catch {
    // Restricted browser pages (about:, chrome://, addons store): gracefully fall back to URL-only
    return {};
  }
}

async function sendCapture(payload) {
  const cfg = await getConfig();
  if (!cfg.apiToken) {
    await enqueueCapture(payload);
    return { queued: true, reason: "Set your Nexus API token in the extension popup." };
  }
  try {
    const res = await fetch(`${cfg.serverUrl}/api/v1/items`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiToken}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      if (res.status >= 500 || res.status === 429) {
        await enqueueCapture(payload);
        return { queued: true, reason: `Server returned ${res.status}; queued for retry.` };
      }
      const err = await res.json().catch(() => ({}));
      return { ok: false, error: err.error || `HTTP ${res.status}` };
    }
    const data = await res.json();
    void flushQueue();
    return { ok: true, data };
  } catch {
    await enqueueCapture(payload);
    return { queued: true, reason: "Offline — saved to local retry queue." };
  }
}

ext.runtime.onInstalled.addListener(() => {
  ext.contextMenus.removeAll(() => {
    ext.contextMenus.create({ id: MENU_PAGE, title: "Save page to Nexus", contexts: ["page"] });
    ext.contextMenus.create({ id: MENU_LINK, title: "Save link to Nexus", contexts: ["link"] });
    ext.contextMenus.create({ id: MENU_SELECTION, title: "Save selection to Nexus", contexts: ["selection"] });
  });
});

ext.contextMenus.onClicked.addListener(async (info, tab) => {
  const url = info.menuItemId === MENU_LINK ? info.linkUrl : info.pageUrl || tab?.url;
  if (!url || !/^https?:\/\//i.test(url)) return;

  let meta = {};
  if (tab?.id && info.menuItemId !== MENU_LINK) {
    meta = await extractTabMeta(tab.id);
  }

  const payload = {
    url,
    title: meta.title || tab?.title || info.linkText || undefined,
    description: meta.description,
    imageUrl: meta.imageUrl && /^https?:\/\//i.test(meta.imageUrl) ? meta.imageUrl : undefined,
    author: meta.author,
    selectedText: info.menuItemId === MENU_SELECTION ? info.selectionText : undefined,
    client: "extension",
    capturedAt: new Date().toISOString(),
    idempotencyKey: makeIdempotencyKey(url, info.selectionText),
  };

  await sendCapture(payload);
});

ext.commands.onCommand.addListener(async (command) => {
  if (command !== "save-current-page") return;
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !/^https?:\/\//i.test(tab.url)) return;
  const meta = tab.id ? await extractTabMeta(tab.id) : {};
  await sendCapture({
    url: tab.url,
    title: meta.title || tab.title,
    description: meta.description,
    imageUrl: meta.imageUrl && /^https?:\/\//i.test(meta.imageUrl) ? meta.imageUrl : undefined,
    author: meta.author,
    client: "extension",
    capturedAt: new Date().toISOString(),
    idempotencyKey: makeIdempotencyKey(tab.url, ""),
  });
});

ext.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "CAPTURE_NOW") {
    sendCapture(msg.payload).then(sendResponse);
    return true;
  }
  if (msg?.type === "FLUSH_QUEUE") {
    flushQueue().then(sendResponse);
    return true;
  }
  if (msg?.type === "EXTRACT_TAB") {
    extractTabMeta(msg.tabId).then(sendResponse);
    return true;
  }
  return false;
});
