// เธรดปั้นหมึก แยกจากเธรดวาด จะได้เลือกหมึกได้แม้กำลังวาดอยู่
import { castMoulds, type InkKind, type Tile } from "../lib/inkmaker";

export type InkAsk = { id: number; glyphs: Tile; kind: InkKind; m: number };

addEventListener("message", ({ data }: MessageEvent<InkAsk>) => {
  try {
    const ok = castMoulds(data.glyphs, data.kind, data.m);
    postMessage({ id: data.id, ok }, { transfer: [ok.sheet] });
  } catch (e) {
    postMessage({ id: data.id, error: e instanceof Error ? e.message : String(e) });
  }
});
