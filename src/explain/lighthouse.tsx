// รูปประภาคารที่วาดด้วยโค้ด ใช้เป็นตัวอย่างในหน้าอธิบาย ไม่ใช้รูปของคนอื่น
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Pt = [number, number];
export const W = 420;
export const H = 540;

export function lighthouse(x: Ctx) {
  const lin = (at: [number, number, number, number], ...stops: [number, string][]) => {
    const g = x.createLinearGradient(...at);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  };
  const poly = (pts: Pt[], fill: string) => {
    x.fillStyle = fill;
    x.beginPath();
    pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.closePath();
    x.fill();
  };
  x.fillStyle = lin([0, 0, 0, 380], [0, "#2f5f93"], [0.55, "#7fb0d3"], [1, "#f6e3c4"]);
  x.fillRect(0, 0, W, 390);
  cloud(x, 96, 92, 1);
  cloud(x, 330, 176, 0.72);
  cloud(x, 70, 238, 0.5);
  sea(x, lin([0, 372, 0, 540], [0, "#5f93ad"], [0.4, "#2c5f7d"], [1, "#143247"]));

  // หน้าผา
  poly(
    [
      [120, 540],
      [150, 468],
      [178, 430],
      [212, 408],
      [300, 398],
      [350, 410],
      [388, 442],
      [420, 470],
      [420, 540],
    ],
    "#3a3230",
  );
  poly(
    [
      [212, 408],
      [300, 398],
      [350, 410],
      [332, 430],
      [262, 424],
      [196, 446],
      [178, 430],
    ],
    "#86a05a",
  );
  poly(
    [
      [178, 430],
      [196, 446],
      [170, 498],
      [150, 468],
    ],
    "#6f625c",
  );
  poly(
    [
      [262, 424],
      [332, 430],
      [320, 500],
      [280, 520],
    ],
    "#574c47",
  );
  poly(
    [
      [232, 446],
      [262, 424],
      [270, 490],
      [240, 520],
    ],
    "#1f1a19",
  );

  // ตัวประภาคาร แถบแดงขาว แสงมาจากซ้าย
  x.save();
  x.beginPath();
  x.moveTo(238, 412);
  x.lineTo(252, 176);
  x.lineTo(300, 176);
  x.lineTo(314, 412);
  x.closePath();
  x.clip();
  x.fillStyle = "#f7f4ee";
  x.fillRect(200, 150, 140, 270);
  x.fillStyle = "#b3262a";
  for (const y of [206, 286, 366]) x.fillRect(200, y, 140, 40);
  x.fillStyle = lin(
    [238, 0, 314, 0],
    [0, "rgba(255,255,255,.35)"],
    [0.3, "rgba(255,255,255,0)"],
    [0.62, "rgba(20,16,30,.28)"],
    [1, "rgba(12,10,22,.78)"],
  );
  x.fillRect(200, 150, 140, 270);
  x.fillStyle = "#17191e";
  for (const [a, y, w, h, r] of [
    [270, 252, 11, 20, 5],
    [268, 332, 11, 20, 5],
    [265, 384, 20, 40, 9],
  ] as const) {
    x.beginPath();
    x.roundRect(a, y, w, h, r);
    x.fill();
  }
  x.restore();

  // ระเบียง ห้องโคม หลังคา
  x.fillStyle = "#17191e";
  x.fillRect(242, 168, 68, 9);
  for (let i = 0; i < 9; i++) x.fillRect(243 + i * 8, 152, 2, 17);
  x.fillRect(241, 150, 70, 3);
  x.fillStyle = "#fff3b8";
  x.fillRect(258, 122, 36, 46);
  x.fillStyle = "#17191e";
  for (const a of [257, 268, 281, 293]) x.fillRect(a, 122, 2.5, 46);
  poly(
    [
      [250, 123],
      [276, 92],
      [302, 123],
    ],
    "#8d1d21",
  );
  poly(
    [
      [276, 92],
      [302, 123],
      [282, 123],
    ],
    "#4a0f12",
  );
  x.fillRect(274.5, 78, 3, 16);
  gulls(x);
}

function cloud(x: Ctx, cx: number, cy: number, k: number) {
  for (const [dx, dy, r] of [
    [-52, 8, 20],
    [-28, -4, 28],
    [4, -14, 36],
    [38, -2, 27],
    [62, 10, 17],
  ] as const) {
    const [a, b] = [cx + dx * k, cy + dy * k];
    const g = x.createRadialGradient(a - 6, b - 10, 2, a, b, r * k);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.75, "#f4f6f8");
    g.addColorStop(1, "#c9d6e2");
    x.fillStyle = g;
    x.beginPath();
    x.arc(a, b, r * k, 0, 7);
    x.fill();
  }
}

function sea(x: Ctx, fill: CanvasGradient) {
  x.fillStyle = fill;
  x.fillRect(0, 372, W, 168);
  for (let i = 0; i < 70; i++) {
    const y = 378 + (i * i) / 34;
    if (y > 536) break;
    for (let k = 0; k < 6; k++) {
      const px = ((i * 97 + k * 83) % 440) - 10;
      x.strokeStyle = (i + k) % 3 ? "rgba(235,246,250,.75)" : "rgba(10,34,50,.7)";
      x.lineWidth = 1 + (y - 370) / 90;
      x.beginPath();
      x.moveTo(px, y);
      x.quadraticCurveTo(px + 12, y - 4, px + 14 + (y - 360) / 5, y);
      x.stroke();
    }
  }
}

function gulls(x: Ctx) {
  x.strokeStyle = "#1b2a38";
  x.lineWidth = 2.4;
  for (const [a, b, k] of [
    [150, 170, 1],
    [178, 196, 0.8],
    [120, 204, 0.7],
    [360, 92, 0.9],
  ] as const) {
    x.beginPath();
    x.moveTo(a - 13 * k, b - 5 * k);
    x.quadraticCurveTo(a - 5 * k, b - 8 * k, a, b);
    x.quadraticCurveTo(a + 5 * k, b - 8 * k, a + 13 * k, b - 5 * k);
    x.stroke();
  }
}
