import "../../../../../__tests__/test-browser-apis";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RowsNearScreen } from "../rows-near-screen";

/** What the observer of one block of rows tells it: whether it is near, and its size. */
type Tell = (near: boolean, width: number, height: number) => void;

let blocks: Tell[] = [];

class ObserverStandIn implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = "";
  readonly scrollMargin = "";
  readonly thresholds = [];

  constructor(private readonly callback: IntersectionObserverCallback) {}

  observe(): void {
    blocks.push((near, width, height) => {
      this.callback(
        [
          {
            isIntersecting: near,
            boundingClientRect: new DOMRect(0, 0, width, height),
          } as IntersectionObserverEntry,
        ],
        this,
      );
    });
  }

  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

beforeEach(() => {
  blocks = [];
  vi.stubGlobal("IntersectionObserver", ObserverStandIn);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Sixty rows, which stand in three blocks; `always` is drawn wherever it is. */
function drawRows(always: number): void {
  render(
    <RowsNearScreen
      always={always}
      rows={Array.from({ length: 60 }, (_, index) => (
        <button key={index} type="button">
          row {index}
        </button>
      ))}
    />,
  );
}

function drawn(): number {
  return screen.queryAllByRole("button").length;
}

function row(index: number): HTMLElement | null {
  return screen.queryByRole("button", { name: `row ${index}` });
}

/** The second block, rows 25 to 49, is told where it is. */
function tellSecond(near: boolean, width: number, height: number): void {
  act(() => blocks[1](near, width, height));
}

describe("a long table's rows", () => {
  it("are all drawn near the top, and a block told it is away empties, keeping its height, until it is near again", () => {
    drawRows(-1);
    expect(drawn()).toBe(60);
    const box = row(25)?.parentElement;

    tellSecond(false, 800, 2500);

    expect(drawn()).toBe(35);
    expect(row(25)).toBeNull();
    expect(box?.style.height).toBe("2500px");

    tellSecond(true, 800, 2500);

    expect(drawn()).toBe(60);
    expect(box?.style.height).toBe("");
  });

  it("stay while their tab is not in front, when a block has no size to be far away with", () => {
    drawRows(-1);

    tellSecond(false, 0, 0);

    expect(drawn()).toBe(60);
  });

  it("stay while one of them holds the focus, so that the keyboard still scrolls", () => {
    drawRows(-1);
    act(() => row(30)?.focus());

    tellSecond(false, 800, 1300);
    expect(drawn()).toBe(60);

    act(() => row(30)?.blur());
    tellSecond(false, 800, 1300);
    expect(drawn()).toBe(35);
  });

  it("stay for the block with the row that must be drawn, as a row just added is", () => {
    drawRows(30);

    tellSecond(false, 800, 1300);

    expect(drawn()).toBe(60);
  });
});
