import type { RealtimeClientOptions } from "@supabase/realtime-js";
import WebSocket from "ws";

/**
 * supabase-js needs a WebSocket constructor even though this app never opens a realtime
 * channel on the server. Node 22+ has one built in; on Node 20 we hand it `ws`.
 */
export const nodeRealtime: RealtimeClientOptions =
  typeof globalThis.WebSocket === "undefined"
    ? { transport: WebSocket as unknown as RealtimeClientOptions["transport"] }
    : {};
