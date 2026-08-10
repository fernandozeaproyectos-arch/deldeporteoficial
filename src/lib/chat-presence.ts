import { supabase } from "@/integrations/supabase/client";

type PresenceListener = (online: number) => void;

type PresenceStore = {
  listeners: Set<PresenceListener>;
  online: number;
  started: boolean;
};

const STORE_KEY = "__deldeporte_chat_presence__";

function getStore(): PresenceStore {
  const root = globalThis as typeof globalThis & {
    [STORE_KEY]?: PresenceStore;
  };
  if (!root[STORE_KEY]) {
    root[STORE_KEY] = {
      listeners: new Set<PresenceListener>(),
      online: 0,
      started: false,
    };
  }
  return root[STORE_KEY];
}

function startPresence(store: PresenceStore) {
  if (store.started || typeof window === "undefined") return;
  store.started = true;

  const key = `viewer-${crypto.randomUUID()}`;
  const channel = supabase.channel("chat-presence", {
    config: { presence: { key } },
  });

  // Realtime requires every callback to be registered before subscribe().
  channel.on("presence", { event: "sync" }, () => {
    store.online = Object.keys(channel.presenceState()).length;
    for (const listener of store.listeners) listener(store.online);
  });

  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      void channel.track({ at: new Date().toISOString() });
    }
  });
}

export function subscribeToChatPresence(listener: PresenceListener) {
  const store = getStore();
  store.listeners.add(listener);
  listener(store.online);
  startPresence(store);

  return () => {
    store.listeners.delete(listener);
  };
}