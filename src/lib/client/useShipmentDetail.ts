"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ShipmentDetailResponseSchema,
  type ConnectionState,
  type DetailLoadState,
  type ShipmentDetail,
  type ShipmentListItem,
} from "@/types";
import { overlayLiveItemOnDetail } from "./realtimeMerge";

type DetailState = {
  forId: string | null;
  detail: ShipmentDetail | null;
  loadState: DetailLoadState;
};

export function useShipmentDetail(
  id: string | null,
  live: ShipmentListItem | undefined,
  connection: ConnectionState = "live",
  enabled = true,
): {
  detail: ShipmentDetail | null;
  loadState: DetailLoadState;
  retry: () => void;
} {
  const [state, setState] = useState<DetailState>({
    forId: null,
    detail: null,
    loadState: "idle",
  });
  const [reloadNonce, setReloadNonce] = useState(0);

  const isMountedRef = useRef(true);
  const activeIdRef = useRef<string | null>(id);
  const prevConnectionRef = useRef<ConnectionState>(connection);
  const lastFetchedStatusRef = useRef<string | null>(null);

  useEffect(() => {
    activeIdRef.current = id;
  }, [id]);

  const fetchDetail = useCallback(
    async (targetId: string, background = false) => {
      if (!enabled) {
        return;
      }
      try {
        const response = await fetch(
          `/api/shipments/${encodeURIComponent(targetId)}`,
          { cache: "no-store" },
        );
        if (!isMountedRef.current || activeIdRef.current !== targetId) {
          return;
        }
        if (response.status === 404) {
          setState({ forId: targetId, detail: null, loadState: "not_found" });
          return;
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json: unknown = await response.json();
        const parsed = ShipmentDetailResponseSchema.safeParse(json);
        if (!parsed.success) {
          throw new Error("Invalid /api/shipments/[id] response shape");
        }
        if (!isMountedRef.current || activeIdRef.current !== targetId) {
          return;
        }
        lastFetchedStatusRef.current = parsed.data.shipment.status;
        setState({
          forId: targetId,
          detail: parsed.data.shipment,
          loadState: "ready",
        });
      } catch {
        if (!isMountedRef.current || activeIdRef.current !== targetId) {
          return;
        }
        if (!background) {
          setState({ forId: targetId, detail: null, loadState: "error" });
        }
      }
    },
    [enabled],
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled || !id) {
      lastFetchedStatusRef.current = null;
      return;
    }
    queueMicrotask(() => {
      if (isMountedRef.current && activeIdRef.current === id) {
        void fetchDetail(id, false);
      }
    });
  }, [enabled, fetchDetail, id, reloadNonce]);

  // Refetch detail in background when status changes (to refresh recent_events)
  useEffect(() => {
    if (!enabled || !id || !live || live.id !== id) {
      return;
    }
    if (
      lastFetchedStatusRef.current !== null &&
      live.status !== lastFetchedStatusRef.current
    ) {
      void fetchDetail(id, true);
    }
  }, [enabled, fetchDetail, id, live]);

  // Refetch open detail when connection returns to live after a disconnect
  useEffect(() => {
    const prev = prevConnectionRef.current;
    prevConnectionRef.current = connection;
    if (
      enabled &&
      id &&
      connection === "live" &&
      (prev === "reconnecting" || prev === "offline")
    ) {
      void fetchDetail(id, true);
    }
  }, [connection, enabled, fetchDetail, id]);

  const retry = useCallback(() => {
    if (enabled && id) {
      setState({ forId: id, detail: null, loadState: "loading" });
      setReloadNonce((n) => n + 1);
    }
  }, [enabled, id]);

  const activeDetail = state.forId === id ? state.detail : null;
  const activeLoadState: DetailLoadState =
    !enabled || !id ? "idle" : state.forId === id ? state.loadState : "loading";

  const overlaidDetail = useMemo(
    () => overlayLiveItemOnDetail(activeDetail, live),
    [activeDetail, live],
  );

  return { detail: overlaidDetail, loadState: activeLoadState, retry };
}
