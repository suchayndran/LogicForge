import { canRedo, canUndo, checkpoint, initHistory, redo, setPresent, undo } from "./history";

test("undo and redo walk through changes", () => {
  let h = initHistory(1);
  h = setPresent(checkpoint(h), 2);
  h = setPresent(checkpoint(h), 3);
  expect(h.present).toBe(3);
  h = undo(h);
  expect(h.present).toBe(2);
  h = undo(h);
  expect(h.present).toBe(1);
  expect(canUndo(h)).toBe(false);
  h = redo(h);
  expect(h.present).toBe(2);
});

test("a new change clears the redo list", () => {
  let h = setPresent(checkpoint(initHistory(1)), 2);
  h = undo(h);
  expect(canRedo(h)).toBe(true);
  h = setPresent(checkpoint(h), 5);
  expect(canRedo(h)).toBe(false);
});

test("changes without a checkpoint do not add undo steps", () => {
  let h = initHistory(1);
  h = setPresent(h, 2);
  expect(canUndo(h)).toBe(false);
});

test("history is capped", () => {
  let h = initHistory(0);
  for (let i = 1; i <= 150; i++) h = setPresent(checkpoint(h), i);
  expect(h.past.length).toBe(100);
});
