"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  InventoryResponseSchema,
  type ConnectionState,
  type InventoryStatusItem,
  type LoadState,
} from "@/types";
import { MOCK_INVENTORY_ITEMS, MOCK_INVENTORY_LABEL } from "./mockInventory";
import {
  DISCONNECTED_BANNER_TEXT,
  formatDaysOfCover,
  isDisconnected,
  sortInventoryItems,
} from "./shipmentFormatting";

export type InventoryPanelProps = {
  mockMode?: boolean;
  connection: ConnectionState;
  refreshTrigger: string;
};

export function InventoryPanel({
  mockMode = false,
  connection,
  refreshTrigger,
}: InventoryPanelProps) {
  const [items, setItems] = useState<InventoryStatusItem[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");

  const isMountedRef = useRef(true);
  const lastTriggerRef = useRef<string>(refreshTrigger);
  const prevConnectionRef = useRef<ConnectionState>(connection);

  const fetchInventory = useCallback(
    async (background = false) => {
      if (mockMode) {
        return;
      }
      if (!background) {
        setLoadState("loading");
      }
      try {
        const response = await fetch("/api/inventory", { cache: "no-store" });
        if (!isMountedRef.current) {
          return;
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json: unknown = await response.json();
        const parsed = InventoryResponseSchema.safeParse(json);
        if (!parsed.success) {
          throw new Error("Invalid /api/inventory response shape");
        }
        if (!isMountedRef.current) {
          return;
        }
        setItems(parsed.data.items);
        setLoadState("ready");
      } catch {
        if (!isMountedRef.current) {
          return;
        }
        if (!background) {
          setLoadState("error");
        }
      }
    },
    [mockMode],
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (mockMode) {
      return;
    }
    queueMicrotask(() => {
      if (isMountedRef.current) {
        void fetchInventory(false);
      }
    });
  }, [fetchInventory, mockMode]);

  useEffect(() => {
    if (mockMode) {
      return;
    }
    if (refreshTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = refreshTrigger;
      queueMicrotask(() => {
        if (isMountedRef.current) {
          void fetchInventory(true);
        }
      });
    }
  }, [fetchInventory, mockMode, refreshTrigger]);

  useEffect(() => {
    const prev = prevConnectionRef.current;
    prevConnectionRef.current = connection;
    if (
      !mockMode &&
      connection === "live" &&
      (prev === "reconnecting" || prev === "offline")
    ) {
      queueMicrotask(() => {
        if (isMountedRef.current) {
          void fetchInventory(true);
        }
      });
    }
  }, [connection, fetchInventory, mockMode]);

  const effectiveItems = mockMode ? MOCK_INVENTORY_ITEMS : items;
  const effectiveLoadState: LoadState = mockMode ? "ready" : loadState;
  const showMockLabel = mockMode;

  const sortedItems = useMemo(
    () => sortInventoryItems(effectiveItems),
    [effectiveItems],
  );

  return (
    <section aria-label="Inventory" className="panel-section">
      <h2>
        Inventory ({sortedItems.length}){" "}
        {showMockLabel && (
          <span className="mock-badge" aria-label="Using mock inventory data">
            {MOCK_INVENTORY_LABEL}
          </span>
        )}
      </h2>

      {isDisconnected(connection) && (
        <div role="status" className="banner-disconnected">
          {DISCONNECTED_BANNER_TEXT}
        </div>
      )}

      {effectiveLoadState === "loading" && <p>Loading inventory...</p>}

      {effectiveLoadState === "error" && (
        <div role="alert">
          <p>Could not load inventory.</p>
          <button type="button" onClick={() => void fetchInventory(false)}>
            Retry
          </button>
        </div>
      )}

      {effectiveLoadState === "ready" && sortedItems.length === 0 && (
        <p>No inventory items.</p>
      )}

      {effectiveLoadState === "ready" && sortedItems.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>On hand</th>
              <th>Incoming</th>
              <th>At risk</th>
              <th>Days of cover</th>
              <th>Status</th>
              <th>Recommended order</th>
            </tr>
          </thead>
          <tbody>
            {sortedItems.map((item) => (
              <tr key={item.sku}>
                <td title={item.name}>{item.sku}</td>
                <td>{item.on_hand}</td>
                <td>{item.incoming}</td>
                <td>{item.at_risk_quantity}</td>
                <td>{formatDaysOfCover(item.days_of_cover)}</td>
                <td>{item.shortage ? "SHORTAGE" : "OK"}</td>
                <td>{item.reorder_qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
