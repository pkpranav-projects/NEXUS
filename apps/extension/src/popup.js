const ext = globalThis.browser ?? globalThis.chrome;

const $ = (id) => document.getElementById(id);

let currentMeta = {};
let serverUrl = "http://localhost:3000";

async function init() {
  const stored = await ext.storage.local.get(["serverUrl", "apiToken", "offlineQueue"]);
  serverUrl = (stored.serverUrl || "http://localhost:3000").replace(/\/+$/, "");
  $("server-url").value = serverUrl;
  $("api-token").value = stored.apiToken || "";

  const qLen = Array.isArray(stored.offlineQueue) ? stored.offlineQueue.length : 0;
  $("queue-info").textContent = qLen > 0 ? `${qLen} capture(s) queued offline.` : "";

  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  if (tab?.url) {
    $("url").value = tab.url;
    $("title").value = tab.title || "";
    if (tab.id && /^https?:\/\//i.test(tab.url)) {
      currentMeta = (await ext.runtime.sendMessage({ type: "EXTRACT_TAB", tabId: tab.id }).catch(() => ({}))) || {};
      if (currentMeta.title) $("title").value = currentMeta.title;
    }
  }

  if (stored.apiToken) {
    try {
      const res = await fetch(`${serverUrl}/api/collections`, {
        headers: { Authorization: `Bearer ${stored.apiToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        const select = $("collection");
        for (const c of data.collections || []) {
          const opt = document.createElement("option");
          opt.value = c.id;
          opt.textContent = c.name;
          select.appendChild(opt);
        }
      }
    } catch {
      // Offline or unreachable; still allow queueing capture
    }
  } else {
    $("status").textContent = "Open Settings to paste your Nexus API token.";
  }
}

$("toggle-settings").addEventListener("click", () => {
  const cap = $("capture-view");
  const set = $("settings-view");
  const showSettings = set.hidden;
  set.hidden = !showSettings;
  cap.hidden = showSettings;
  $("toggle-settings").textContent = showSettings ? "Back" : "Settings";
});

$("open-nexus").addEventListener("click", () => {
  ext.tabs.create({ url: serverUrl });
});

$("save-settings").addEventListener("click", async () => {
  serverUrl = ($("server-url").value || "http://localhost:3000").replace(/\/+$/, "");
  const apiToken = $("api-token").value.trim();
  await ext.storage.local.set({ serverUrl, apiToken });
  $("settings-status").textContent = "Saved connection settings.";
});

$("flush-btn").addEventListener("click", async () => {
  const res = await ext.runtime.sendMessage({ type: "FLUSH_QUEUE" });
  $("settings-status").textContent = `Synced ${res?.flushed ?? 0}, remaining ${res?.remaining ?? 0}.`;
});

$("save-btn").addEventListener("click", async () => {
  const url = $("url").value.trim();
  if (!/^https?:\/\//i.test(url)) {
    $("status").textContent = "Please enter a valid http(s) URL.";
    return;
  }
  $("save-btn").disabled = true;
  $("status").textContent = "Saving...";
  const payload = {
    url,
    title: $("title").value.trim() || undefined,
    description: currentMeta.description,
    imageUrl: currentMeta.imageUrl && /^https?:\/\//i.test(currentMeta.imageUrl) ? currentMeta.imageUrl : undefined,
    author: currentMeta.author,
    note: $("note").value.trim() || undefined,
    tags: $("tags").value.split(",").map((t) => t.trim()).filter(Boolean),
    collectionIds: $("collection").value ? [$("collection").value] : undefined,
    client: "extension_popup",
    capturedAt: new Date().toISOString(),
    idempotencyKey: `extp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
  };

  const res = await ext.runtime.sendMessage({ type: "CAPTURE_NOW", payload });
  $("save-btn").disabled = false;
  if (res?.ok) {
    $("status").textContent = res.data?.duplicated ? "Already saved — updated note & tags!" : "Saved to Nexus library!";
  } else if (res?.queued) {
    $("status").textContent = res.reason || "Queued offline.";
  } else {
    $("status").textContent = res?.error || "Failed to save.";
  }
});

void init();
