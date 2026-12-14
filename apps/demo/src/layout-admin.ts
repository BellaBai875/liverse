export type LayoutProfile = { id: string; name: string; seats1F: number; chart?: string };
export type ShowProfile = { id: string; name: string; layoutId: string };

export const initialLayouts: LayoutProfile[] = [
  { id: "shanghai-full-1184", name: "全坐席（有过道）1184", seats1F: 776, chart: "/seat-plan-1184.png" },
  { id: "shanghai-full-1208", name: "全坐席 1208（现有数据）", seats1F: 800 },
];

export const initialShows: ShowProfile[] = [
  { id: "A", name: "演示场次 A", layoutId: initialLayouts[0].id },
  { id: "B", name: "演示场次 B", layoutId: initialLayouts[0].id },
];

const STORAGE_KEY = "liverse.seat-admin.v1";

export function readSeatAdminState(): { layouts: LayoutProfile[]; shows: ShowProfile[] } {
  if (typeof localStorage === "undefined") return { layouts: initialLayouts, shows: initialShows };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(saved?.layouts) && Array.isArray(saved?.shows)) return saved;
  } catch { /* Ignore invalid browser data and use the supplied demo configuration. */ }
  return { layouts: initialLayouts, shows: initialShows };
}

export function writeSeatAdminState(state: { layouts: LayoutProfile[]; shows: ShowProfile[] }) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function getLayoutForShow(showName: string) {
  const state = readSeatAdminState();
  const show = state.shows.find((item) => item.name === showName) ?? state.shows[0];
  return state.layouts.find((layout) => layout.id === show?.layoutId) ?? initialLayouts[0];
}
