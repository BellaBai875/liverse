import placement from "./mock/shanghai-3d-placement-estimate.json";
import mock from "./mock/shanghai.json";
import { getActiveLayout, getSeats } from "./demo-data";

export type Floor = "1F" | "2F";
export type CameraMode = "场馆总览" | "观众视角" | "手机取景";
export type SeatRef = { floor: Floor; row: number; number: number };
export type ModelSeat = SeatRef & {
  id: string;
  position: [number, number, number];
  yaw: number;
  obstructed: boolean;
};

export const venueParameters = placement.parameters;
export const tierRows = placement.rows.filter((row) => row.floor === "2F");
const fixed2F = placement.seats.filter((seat) => seat.floor === "2F").map((seat) => ({
  id: seat.id, floor: "2F" as const, row: seat.row, number: seat.number,
  position: seat.position_m as [number, number, number], yaw: seat.yaw_rad,
  obstructed: seat.obstructed_2f_source_mark,
}));
const estimated1F = placement.seats.filter((seat) => seat.floor === "1F");
export const modelSeats: ModelSeat[] = [];
export const modelSeatCounts = { "1F": 0, "2F": fixed2F.length };
export function refreshModelSeats() {
  const firstFloor = getSeats("1F").map((seat) => {
    const source = estimated1F.find((item) => item.row === seat.row && item.number === seat.number);
    const useUploadedPlan = getActiveLayout().seats1F === 776;
    return {
      id: source?.id ?? `1F-R${String(seat.row).padStart(2, "0")}-S${String(seat.number).padStart(2, "0")}`,
      floor: "1F" as const, row: seat.row, number: seat.number,
      position: useUploadedPlan
        ? [((seat.x - 500) / 1000) * 29.05, 0, 2 + ((seat.y - 150) / 720) * 25] as [number, number, number]
        : source?.position_m as [number, number, number] | undefined ?? [((seat.x - 500) / 1000) * 29.05, 0, 2 + ((seat.y - 150) / 720) * 25],
      yaw: useUploadedPlan ? 0 : source?.yaw_rad ?? 0,
      obstructed: seat.row >= mock.model.obstructed1FFirstRow,
    };
  });
  modelSeats.splice(0, modelSeats.length, ...firstFloor, ...fixed2F);
  modelSeatCounts["1F"] = firstFloor.length;
}
refreshModelSeats();

export function findModelSeat(ref: SeatRef | null) {
  return ref ? modelSeats.find((seat) => seat.floor === ref.floor && seat.row === ref.row && seat.number === ref.number) : undefined;
}

export const modelSpec = { ...mock.model, target: mock.model.target as [number, number, number] };
