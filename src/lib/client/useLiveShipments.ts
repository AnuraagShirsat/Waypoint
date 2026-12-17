"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  ShipmentsListResponseSchema,
  type ConnectionState,
  type LoadState,
  type ShipmentListItem,
} from "@/types";
import {
  applyShipmentRowUpdate,
  applyTruckRowUpdate,
} from "./realtimeMerge";
import { getSupabaseBrowserClient } from "./supabase";

type BufferedEvent = {
  table: "shipments" | "trucks";
  row: unknown;
};

const BASE_RECONNECT_MS = 1000;
const MAX_RECONNECT_MS = 15000;

export function useLiveShipments(enabled = true): {
  items: ShipmentListItem[];
  loadState: LoadState;
  connection: ConnectionState;
  retry: () => void;
} {
  const [items, setItems] = useState<ShipmentListItem[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [connection, setConnection] = useState<ConnectionState>(() =>
    getSupabaseBrowserClient() ? "connecting" : "offline",
  );

  const isMountedRef = useRef(true);
  const initialFetchDoneRef = useRef(false);
  const needsRefetchRef = useRef(false);
  const bufferedEventsRef = useRef<BufferedEvent[]>([]);
  const hadConnectedOnceRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const fetchShipmentsRef = useRef<() => Promise<void>>(async () => {});

  const fetchShipments = useCallback(async () => {
    if (!enabled) {
      return;
    }
    try {
      const response = await fetch("/api/shipments", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const json: unknown = await response.json();
      const parsed = ShipmentsListResponseSchema.safeParse(json);
      if (!parsed.success) {
        throw new Error("Invalid /api/shipments response shape");
      }

      if (!isMountedRef.current) {
        return;
      }

      let merged = parsed.data.shipments;
      const buffered = bufferedEventsRef.current;
      bufferedEventsRef.current = [];
      for (const ev of buffered) {
        merged =
          ev.table === "shipments"
            ? applyShipmentRowUpdate(merged, ev.row)
            : applyTruckRowUpdate(merged, ev.row);
      }

      initialFetchDoneRef.current = true;
      setItems(merged);
      setLoadState("ready");

      if (needsRefetchRef.current) {
        needsRefetchRef.current = false;
        void fetchShipmentsRef.current();
      }
    } catch {
      if (!isMountedRef.current) {
        return;
      }
      setLoadState("error");
    }
  }, [enabled]);

  useEffect(() => {
    fetchShipmentsRef.current = fetchShipments;
  }, [fetchShipments]);

  const subscribeRef = useRef<() => void>(() => {});

  const scheduleReconnect = useCallback(() => {
    if (!isMountedRef.current || !enabled) {
      return;
    }
    clearReconnectTimer();
    const attempt = reconnectAttemptRef.current;
    const delayMs = Math.min(
      BASE_RECONNECT_MS * Math.pow(2, attempt),
      MAX_RECONNECT_MS,
    );
    reconnectAttemptRef.current = attempt + 1;

    reconnectTimerRef.current = setTimeout(() => {
      if (!isMountedRef.current || !enabled) {
        return;
      }
      setConnection("reconnecting");
      subscribeRef.current();
    }, delayMs);
  }, [clearReconnectTimer, enabled]);

  const subscribeToRealtime = useCallback(() => {
    if (!enabled || !isMountedRef.current) {
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      queueMicrotask(() => {
        if (isMountedRef.current) {
          setConnection("offline");
        }
      });
      return;
    }

    if (channelRef.current) {
      void supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    const channel = supabase
      .channel("waypoint-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "shipments" },
        (payload) => {
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "DELETE"
          ) {
            if (initialFetchDoneRef.current) {
              void fetchShipments();
            } else {
              needsRefetchRef.current = true;
            }
            return;
          }
          if (payload.eventType === "UPDATE") {
            if (!initialFetchDoneRef.current) {
              bufferedEventsRef.current.push({
                table: "shipments",
                row: payload.new,
              });
            } else {
              setItems((prev) => applyShipmentRowUpdate(prev, payload.new));
            }
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trucks" },
        (payload) => {
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "DELETE"
          ) {
            if (initialFetchDoneRef.current) {
              void fetchShipments();
            } else {
              needsRefetchRef.current = true;
            }
            return;
          }
          if (payload.eventType === "UPDATE") {
            if (!initialFetchDoneRef.current) {
              bufferedEventsRef.current.push({
                table: "trucks",
                row: payload.new,
              });
            } else {
              setItems((prev) => applyTruckRowUpdate(prev, payload.new));
            }
          }
        },
      )
      .subscribe((status) => {
        if (!isMountedRef.current) {
          return;
        }
        if (status === "SUBSCRIBED") {
          clearReconnectTimer();
          reconnectAttemptRef.current = 0;
          if (hadConnectedOnceRef.current) {
            void fetchShipments();
          }
          hadConnectedOnceRef.current = true;
          setConnection("live");
        } else if (
          status === "CLOSED" ||
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT"
        ) {
          setConnection("offline");
          scheduleReconnect();
        }
      });

    channelRef.current = channel;
  }, [clearReconnectTimer, enabled, fetchShipments, scheduleReconnect]);

  useEffect(() => {
    subscribeRef.current = subscribeToRealtime;
  }, [subscribeToRealtime]);

  useEffect(() => {
    isMountedRef.current = true;
    if (!enabled) {
      return;
    }

    initialFetchDoneRef.current = false;
    needsRefetchRef.current = false;
    bufferedEventsRef.current = [];
    hadConnectedOnceRef.current = false;
    reconnectAttemptRef.current = 0;

    // Subscribe first, then fetch initial list, then apply buffered events.
    subscribeToRealtime();
    queueMicrotask(() => {
      if (isMountedRef.current) {
        void fetchShipments();
      }
    });

    const handleOffline = () => {
      if (isMountedRef.current) {
        setConnection("offline");
      }
    };

    const handleOnline = () => {
      if (isMountedRef.current) {
        clearReconnectTimer();
        reconnectAttemptRef.current = 0;
        setConnection("reconnecting");
        subscribeToRealtime();
      }
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      isMountedRef.current = false;
      clearReconnectTimer();
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      const supabase = getSupabaseBrowserClient();
      if (supabase && channelRef.current) {
        void supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [clearReconnectTimer, enabled, fetchShipments, subscribeToRealtime]);

  const retry = useCallback(() => {
    if (!enabled) {
      return;
    }
    setLoadState((prev) => (prev === "error" ? "loading" : prev));
    void fetchShipments();
    if (connection !== "live") {
      clearReconnectTimer();
      reconnectAttemptRef.current = 0;
      setConnection("reconnecting");
      subscribeToRealtime();
    }
  }, [
    clearReconnectTimer,
    connection,
    enabled,
    fetchShipments,
    subscribeToRealtime,
  ]);

  return { items, loadState, connection, retry };
}
