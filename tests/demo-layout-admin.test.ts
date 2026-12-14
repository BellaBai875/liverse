import { afterEach, describe, expect, it } from "vitest";
import { getLayoutForShow, initialLayouts, initialShows, readSeatAdminState, writeSeatAdminState } from "../apps/demo/src/layout-admin";
import { getSeatCounts, getSeats, setActiveShowLayout } from "../apps/demo/src/demo-data";
import { findModelSeat, modelSeatCounts, modelSeats, refreshModelSeats } from "../apps/demo/src/venue-data";

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
    removeItem: (key: string) => memory.delete(key),
  },
});

afterEach(() => {
  memory.clear();
  setActiveShowLayout(initialShows[0].name);
  refreshModelSeats();
});

describe("Shanghai seat layout administration", () => {
  it("starts with the supplied 1184-seat plan and keeps 2F fixed", () => {
    expect(initialLayouts[0]).toMatchObject({ name: "全坐席（有过道）1184", seats1F: 776, chart: "/seat-plan-1184.png" });
    expect(getSeatCounts()).toEqual({ "1F": 776, "2F": 408 });
    expect(modelSeatCounts).toEqual({ "1F": 776, "2F": 408 });
  });

  it("allows shows to reuse a layout and keeps 2D and 3D seat references aligned", () => {
    const state = readSeatAdminState();
    state.shows[1].layoutId = state.shows[0].layoutId;
    writeSeatAdminState(state);
    expect(getLayoutForShow(initialShows[1].name).id).toBe(initialLayouts[0].id);
    setActiveShowLayout(initialShows[1].name);
    refreshModelSeats();
    const seat = getSeats("1F").find((item) => item.row === 1 && item.number === 20)!;
    const modelSeat = findModelSeat({ floor: "1F", row: seat.row, number: seat.number })!;
    expect(modelSeats).toHaveLength(1184);
    expect(modelSeat.position).toEqual([((seat.x - 500) / 1000) * 29.05, 0, 2 + ((seat.y - 150) / 720) * 25]);
  });

  it("supports the existing 1208-seat layout while retaining the fixed 2F", () => {
    const state = readSeatAdminState();
    state.shows[0].layoutId = initialLayouts[1].id;
    writeSeatAdminState(state);
    setActiveShowLayout(initialShows[0].name);
    refreshModelSeats();
    expect(modelSeats).toHaveLength(1208);
    expect(getSeatCounts()).toEqual({ "1F": 800, "2F": 408 });
  });
});
