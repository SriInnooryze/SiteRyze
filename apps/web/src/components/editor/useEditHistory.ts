"use client";

import type { SiteContent, Theme } from "@siteryze/shared";
import { useRef, useState } from "react";

export interface Snapshot {
  content: SiteContent;
  theme: Theme;
}

const fieldIds = new WeakMap<Element, number>();
let nextFieldId = 1;

/** A key for "the field the user is typing in", so each field gets its own undo steps. */
export function focusedFieldKey(): string {
  const el = typeof document !== "undefined" ? document.activeElement : null;
  if (!el || el === document.body) return "none";
  if (!fieldIds.has(el)) fieldIds.set(el, nextFieldId++);
  return `field:${fieldIds.get(el)}`;
}

/** Changes with the same key less than this far apart become one undo step (e.g. typing a word). */
const GROUP_MS = 800;
const LIMIT = 100;

/**
 * Undo/redo for the editor. Call `record(current, key)` just BEFORE applying a change.
 * Typing uses a shared key so a burst of keystrokes is one step; one-off actions
 * (move, delete, add) pass a unique key so each is its own step.
 */
export function useEditHistory() {
  const past = useRef<Snapshot[]>([]);
  const future = useRef<Snapshot[]>([]);
  const last = useRef<{ at: number; key: string } | null>(null);
  const [, rerender] = useState(0);

  function record(current: Snapshot, key: string) {
    const now = Date.now();
    const l = last.current;
    const sameBurst = l && l.key === key && now - l.at < GROUP_MS;
    if (!sameBurst) {
      past.current.push(current);
      if (past.current.length > LIMIT) past.current.shift();
    }
    last.current = { at: now, key };
    future.current = [];
    rerender((n) => n + 1);
  }

  function undo(current: Snapshot): Snapshot | null {
    const prev = past.current.pop();
    if (!prev) return null;
    future.current.push(current);
    last.current = null;
    rerender((n) => n + 1);
    return prev;
  }

  function redo(current: Snapshot): Snapshot | null {
    const next = future.current.pop();
    if (!next) return null;
    past.current.push(current);
    last.current = null;
    rerender((n) => n + 1);
    return next;
  }

  return { record, undo, redo, canUndo: past.current.length > 0, canRedo: future.current.length > 0 };
}
