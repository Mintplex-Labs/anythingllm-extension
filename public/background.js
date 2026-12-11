// One-click prompts that run against the selected text in the side panel.
const QUICK_ACTIONS = {
  summarize: {
    title: "Summarize",
    prompt: "Summarize the selected text.",
  },
  explain: {
    title: "Explain",
    prompt: "Explain the selected text in simple terms.",
  },
  rewrite: {
    title: "Rewrite",
    prompt:
      "Rewrite the selected text to be clearer and more concise. Reply with only the rewritten text.",
  },
  fixGrammar: {
    title: "Fix spelling and grammar",
    prompt:
      "Fix any spelling and grammar mistakes in the selected text without changing its meaning. Reply with only the corrected text.",
  },
};

const ContextMenuModel = {
  async create(workspaces) {
    await chrome.contextMenus.removeAll();

    chrome.contextMenus.create({
      id: "chatWithPage",
      title: "Chat with page",
      contexts: ["page"],
    });
    chrome.contextMenus.create({
      id: "addImageToChat",
      title: "Add image to chat",
      contexts: ["image"],
    });
    chrome.contextMenus.create({
      id: "askAnythingLLM",
      title: "Ask AnythingLLM about this",
      contexts: ["selection"],
    });
    for (const [id, action] of Object.entries(QUICK_ACTIONS)) {
      chrome.contextMenus.create({
        id: `quickAction-${id}`,
        title: action.title,
        contexts: ["selection"],
      });
    }
    chrome.contextMenus.create({
      id: "separator",
      type: "separator",
      contexts: ["selection"],
    });

    if (workspaces && workspaces.length > 0) {
      chrome.contextMenus.create({
        id: "saveToAnythingLLM",
        title: "Save selected to AnythingLLM",
        contexts: ["selection"],
      });

      chrome.contextMenus.create({
        id: "embedToWorkspace",
        title: "Embed selected content to workspace",
        contexts: ["selection"],
      });

      chrome.contextMenus.create({
        id: "saveEntirePageToAnythingLLM",
        title: "Save entire page to AnythingLLM",
        contexts: ["page"],
      });

      chrome.contextMenus.create({
        id: "embedEntirePageToWorkspace",
        title: "Embed entire page to workspace",
        contexts: ["page"],
      });

      workspaces.forEach((workspace) => {
        chrome.contextMenus.create({
          id: `workspace-selected-${workspace.id}`,
          parentId: "embedToWorkspace",
          title: workspace.name,
          contexts: ["selection"],
        });
        chrome.contextMenus.create({
          id: `workspace-page-${workspace.id}`,
          parentId: "embedEntirePageToWorkspace",
          title: workspace.name,
          contexts: ["page"],
        });
      });
    } else {
      chrome.contextMenus.create({
        id: "saveToAnythingLLM",
        title: "Save selected to AnythingLLM",
        contexts: ["selection"],
      });
      chrome.contextMenus.create({
        id: "saveEntirePageToAnythingLLM",
        title: "Save entire page to AnythingLLM",
        contexts: ["page"],
      });
    }
  },

  async remove() {
    await chrome.contextMenus.removeAll();
  },
};

const ExtensionModel = {
  async checkApiKeyValidity() {
    const { apiBase, apiKey } = await chrome.storage.sync.get([
      "apiBase",
      "apiKey",
    ]);

    if (!apiBase || !apiKey) {
      await ContextMenuModel.remove();
      return false;
    }

    const data = await fetch(`${apiBase}/browser-extension/check`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Response not ok.')
        return res.json();
      })
      .catch(() => null);

    if (data === null) {
      await chrome.storage.sync.remove(["apiBase", "apiKey"]);
      await ContextMenuModel.remove();
      return false;
    }

    await ContextMenuModel.create(data.workspaces);
    return true;
  },

  async updateWorkspaces() {
    const { apiBase, apiKey } = await chrome.storage.sync.get([
      "apiBase",
      "apiKey",
    ]);

    if (!apiBase || !apiKey) return await ContextMenuModel.remove();

    const data = await fetch(`${apiBase}/browser-extension/check`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Response not ok.')
        return res.json();
      })
      .catch(() => null);

    if (data === null) return await ContextMenuModel.remove();
    await ContextMenuModel.create(data.workspaces);
    return;
  },

  async saveToAnythingLLM(selectedText, pageTitle, pageUrl) {
    const { apiBase, apiKey } = await chrome.storage.sync.get([
      "apiBase",
      "apiKey",
    ]);
    if (!apiBase || !apiKey) return;

    this.showNotification(
      'loading',
      "Uploading entire page into available documents. Please wait."
    );
    const response = await fetch(
      `${apiBase}/browser-extension/upload-content`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          textContent: selectedText,
          metadata: { title: pageTitle, url: pageUrl },
        }),
      }
    );

    this.handleResponse(response, "save content");
  },

  async embedToWorkspace(workspaceId, selectedText, pageTitle, pageUrl) {
    const { apiBase, apiKey } = await chrome.storage.sync.get([
      "apiBase",
      "apiKey",
    ]);
    if (!apiBase || !apiKey) return;

    this.showNotification(
      'loading',
      "Uploading selected text into workspace. Please wait."
    );
    const response = await fetch(`${apiBase}/browser-extension/embed-content`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        workspaceId,
        textContent: selectedText,
        metadata: { title: pageTitle, url: pageUrl },
      }),
    });

    this.handleResponse(response, "embed content");
  },

  async saveEntirePageToAnythingLLM(pageContent, pageTitle, pageUrl) {
    const { apiBase, apiKey } = await chrome.storage.sync.get([
      "apiBase",
      "apiKey",
    ]);
    if (!apiBase || !apiKey) return;

    this.showNotification(
      'loading',
      "Uploading entire page text into available documents. Please wait."
    );
    const response = await fetch(
      `${apiBase}/browser-extension/upload-content`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          textContent: pageContent,
          metadata: { title: pageTitle, url: pageUrl },
        }),
      }
    );

    this.handleResponse(response, "save entire page");
  },

  async embedEntirePageToWorkspace(
    workspaceId,
    pageContent,
    pageTitle,
    pageUrl
  ) {
    const { apiBase, apiKey } = await chrome.storage.sync.get([
      "apiBase",
      "apiKey",
    ]);
    if (!apiBase || !apiKey) return;

    this.showNotification(
      'loading',
      "Embedding entire page into workspace. Please wait."
    );
    const response = await fetch(`${apiBase}/browser-extension/embed-content`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        workspaceId,
        textContent: pageContent,
        metadata: { title: pageTitle, url: pageUrl },
      }),
    });

    this.handleResponse(response, "embed entire page");
  },

  async handleResponse(response, action) {
    if (response.status === 401 || response.status === 403) {
      await chrome.storage.sync.remove(["apiBase", "apiKey"]);
      await ContextMenuModel.remove();
      this.showNotification(
        'error',
        "Authentication failed. Please reconnect the extension."
      );
    } else if (!response.ok) {
      await this.checkApiKeyValidity();
      this.showNotification("error", `Failed to ${action}. Please try again.`);
    } else {
      this.showNotification(
        "success",
        "Successfully saved content to AnythingLLM."
      );
    }
  },

  /**
   * Shows badge notification on extension icon
   * @param {"success"|"error"|"loading"} type 
   * @param {string} message 
   */
  showNotification(type, message) {
    const NOTIFICATION_MAP = {
      success: {
        title: "Success",
        icon: "✅",
      },
      error: {
        title: "Error",
        icon: "❌",
      },
      loading: {
        title: "Loading",
        icon: "⏳",
      }
    }
    if (!NOTIFICATION_MAP.hasOwnProperty(type)) return;
    const { icon, title } = NOTIFICATION_MAP[type];
    chrome.action.setBadgeText({ text: icon })
    chrome.action.setTitle({ title: `${title}: ${message}` });

    setTimeout(() => {
      chrome.action.setBadgeText({ text: "" });
      chrome.action.setTitle({ title: "AnythingLLM Extension" });
    }, 5000);
  },
};

/**
 * Opens the chat panel: Chrome's side panel, or Firefox's sidebar. Both only
 * open from a user action, so call this before any await in the handler.
 * @param {{windowId?: number, tabId?: number}} options - Chrome only; Firefox opens in the current window
 * @returns {Promise<void>}
 */
function openPanel(options) {
  if (chrome.sidePanel) return chrome.sidePanel.open(options);
  return browser.sidebarAction.open();
}

// Shown when a page asks to connect but the panel could not open on its own,
// which is always the case in Firefox: a page message is not a user action.
const PENDING_CONNECTION_BADGE = "!";
function flagPendingConnection() {
  chrome.action.setBadgeText({ text: PENDING_CONNECTION_BADGE });
  chrome.action.setTitle({
    title: "AnythingLLM: a page wants to connect. Click to review.",
  });
}

// Event Listeners
chrome.runtime.onInstalled.addListener(async () => {
  await ExtensionModel.checkApiKeyValidity();
});

chrome.runtime.onStartup.addListener(async () => {
  await ExtensionModel.updateWorkspaces();
});

chrome.runtime.onMessage.addListener((message, sender, _sendResponse) => {
  if (message.action === "connectionUpdated") return ExtensionModel.checkApiKeyValidity();

  // Connection strings posted by web pages are never saved directly - they are
  // held as a pending request until the user approves them in the side panel.
  if (message.action === "newApiKey") {
    if (sender.id !== chrome.runtime.id || !sender.tab) return;
    const connection = parseConnectionString(message.connectionString);
    if (!connection) return;
    const requestedBy = sender.origin || new URL(sender.url).origin;
    // openPanel must run before any await to keep the user gesture.
    openPanel({ tabId: sender.tab.id }).catch(flagPendingConnection);
    chrome.storage.session.set({
      pendingConnection: { ...connection, requestedBy },
    });
    return;
  }
});

/**
 * Parses an `apiBase|apiKey` connection string.
 * @param {string} connectionString
 * @returns {{apiBase: string, apiKey: string} | null} null if malformed or apiBase is not http(s)
 */
function parseConnectionString(connectionString) {
  if (typeof connectionString !== "string") return null;
  const [apiBase, apiKey] = connectionString.split("|");
  if (!apiBase || !apiKey) return null;
  try {
    const { protocol } = new URL(apiBase);
    if (protocol !== "http:" && protocol !== "https:") return null;
  } catch {
    return null;
  }
  return { apiBase, apiKey };
}

function getPageContent(tabId) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, { action: "getPageContent" }, (response) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else if (response && response.content) {
        resolve(response.content);
      } else {
        reject(new Error("Failed to get page content"));
      }
    });
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  // openPanel must run before any await to keep the user gesture.
  if (
    info.menuItemId === "askAnythingLLM" ||
    info.menuItemId.startsWith("quickAction-")
  ) {
    openPanel({ windowId: tab.windowId });
    const action = QUICK_ACTIONS[info.menuItemId.replace("quickAction-", "")];
    chrome.storage.session.set({
      pendingSelection: {
        id: crypto.randomUUID(),
        text: info.selectionText,
        title: tab.title,
        url: tab.url,
        prompt: action?.prompt ?? null,
      },
    });
    return;
  }

  if (info.menuItemId === "chatWithPage") {
    openPanel({ windowId: tab.windowId });
    chrome.storage.session.set({
      pendingPage: { id: crypto.randomUUID(), tabId: tab.id },
    });
    return;
  }

  if (info.menuItemId === "addImageToChat") {
    openPanel({ windowId: tab.windowId });
    chrome.storage.session.set({
      pendingImage: { id: crypto.randomUUID(), srcUrl: info.srcUrl },
    });
    return;
  }

  if (info.menuItemId === "saveToAnythingLLM") {
    ExtensionModel.saveToAnythingLLM(info.selectionText, tab.title, tab.url);
    return;
  }

  if (info.menuItemId.startsWith("workspace-selected-")) {
    const workspaceId = info.menuItemId.split("-")[2];
    ExtensionModel.embedToWorkspace(
      workspaceId,
      info.selectionText,
      tab.title,
      tab.url
    );
    return;
  }

  if (info.menuItemId === "saveEntirePageToAnythingLLM") {
    getPageContent(tab.id)
      .then((content) => {
        ExtensionModel.saveEntirePageToAnythingLLM(content, tab.title, tab.url);
      })
      .catch((error) => {
        console.error("Error getting page content:", error);
        ExtensionModel.showNotification(
          "error",
          "Failed to get page content. Please try again."
        );
      });
    return;
  }

  if (info.menuItemId.startsWith("workspace-page-")) {
    const workspaceId = info.menuItemId.split("-")[2];
    getPageContent(tab.id)
      .then((content) => {
        ExtensionModel.embedEntirePageToWorkspace(
          workspaceId,
          content,
          tab.title,
          tab.url
        );
      })
      .catch((error) => {
        console.error("Error getting page content:", error);
        ExtensionModel.showNotification(
          "error",
          "Failed to get page content. Please try again."
        );
      });
    return;
  }
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== "open-side-panel" || !tab) return;
  openPanel({ windowId: tab.windowId });
});

// Remove context menu items when connection is lost
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === "sync" && (changes.apiBase || changes.apiKey)) {
    if (!changes.apiBase?.newValue || !changes.apiKey?.newValue) {
      ContextMenuModel.remove();
    }
  }
  if (namespace === "session" && changes.pendingConnection?.oldValue) {
    if (changes.pendingConnection.newValue) return;
    chrome.action.getBadgeText({}).then((text) => {
      if (text !== PENDING_CONNECTION_BADGE) return;
      chrome.action.setBadgeText({ text: "" });
      chrome.action.setTitle({ title: "AnythingLLM Extension" });
    });
  }
});

// The toolbar icon always opens the chat panel; connecting happens in there.
if (chrome.sidePanel) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
} else {
  chrome.action.onClicked.addListener(() => browser.sidebarAction.toggle());
}

// Update workspaces periodically
chrome.alarms.create("updateWorkspaces", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "updateWorkspaces") {
    ExtensionModel.updateWorkspaces();
  }
});
