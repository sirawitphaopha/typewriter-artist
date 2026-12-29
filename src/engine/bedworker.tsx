// เธรดปั้นเสียงคลอ ปั้นเสียงเดียวแล้วถูกปิด
import { BED_MAKERS, type OwnBed } from "../scene/beds";

export type BedAsk = { id: OwnBed; rate: number };

addEventListener("message", ({ data }: MessageEvent<BedAsk>) => {
  const wave = BED_MAKERS[data.id](data.rate);
  postMessage(wave, { transfer: [wave.buffer] });
});
