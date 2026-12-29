type Press = { char?: string; intensity?: number; pan?: number; at?: number };
export class TypewriterAudio {
  /** เสียงคลอที่ใช้แทนของเดิม */
  static beds: Record<string, (rate: number) => AudioBuffer | Promise<AudioBuffer>>;
  /** เปลี่ยนตัวสร้างเสียงของบางเหตุการณ์ */
  static use(voices: Record<string, (g: never, when: number, o: never) => unknown>): void;
  readonly ready: Promise<unknown>;
  readonly ctx: AudioContext;
  unlock(): Promise<void>;
  setMaster(v: number): void;
  setMachine(v: number): void;
  setAmbienceLevel(v: number): void;
  setAmbience(id: string | null): void;
  key(o?: Press): unknown;
  space(o?: Press): unknown;
  backspace(o?: Press): unknown;
  shift(down: boolean, o?: Press): unknown;
  bell(o?: Press): unknown;
  carriageReturn(o?: { cols?: number; lines?: number; at?: number }): unknown;
  lineFeed(o?: { lines?: number; at?: number }): unknown;
  carriageMove(o?: { cols?: number; at?: number }): unknown;
  knob(o?: { clicks?: number; at?: number }): unknown;
  paperIn(o?: { at?: number }): unknown;
  paperOut(o?: { at?: number }): unknown;
  renderOffline(events: { t: number; name: string; args: unknown[] }[], seconds: number, o?: object): Promise<AudioBuffer>;
}
