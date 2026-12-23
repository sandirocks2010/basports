// One 512px panel per side of the shirt, reused in the selector and jersey wave.
export function jerseyPanel(c, kit, name, number) {
  const { code, color, trim, shoulder, ink, city } = kit;
  c.save();
  c.beginPath();
  c.rect(0, 0, 512, 512);
  c.clip();
  function gradient(...stops) {
    const g = c.createLinearGradient(0, 0, 0, 512);
    for (const [y, col] of stops) g.addColorStop(y, col);
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
  }
  function path(fill, ...xy) {
    c.beginPath();
    for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  function mirror(draw) {
    c.save();
    draw();
    c.translate(512, 0);
    c.scale(-1, 1);
    draw();
    c.restore();
  }
  gradient([0, shoulder], [0.32, color], [1, color]);
  switch (code) {
    case "RCB":
      gradient(
        [0, shoulder],
        [0.31, "#111d40"],
        [0.5, "#681437"],
        [0.69, "#d51031"],
        [1, "#ff2432"],
      );
      for (let i = 0; i < 13; i++) {
        const y = 150 + i * 16;
        path("#060f2a30", 0, y, 220, y + 43, 512, y - 25, 260, y + 54);
      }
      mirror(() => {
        path(trim, 0, 15, 205, 0, 130, 24, 0, 41);
        path("#061631", 0, 10, 96, 75, 71, 343, 0, 500);
        path(trim, 89, 71, 99, 71, 70, 358);
      });
      break;
    case "KKR":
      gradient([0, "#301552"], [0.48, "#52228e"], [1, "#31115c"]);
      for (let i = -5; i < 14; i++) {
        const x = i * 54;
        path(
          "#ac77ed30",
          x,
          0,
          x - 132,
          195,
          x - 77,
          201,
          x - 281,
          512,
          x - 44,
          187,
          x - 99,
          182,
        );
        path(
          "#1d093b45",
          x,
          512,
          x + 100,
          359,
          x + 77,
          354,
          x + 236,
          97,
          x + 48,
          360,
          x + 78,
          367,
        );
      }
      mirror(() => {
        path(trim, 0, 0, 186, 0, 85, 62, 0, 173);
        for (let i = 0; i < 3; i++)
          path(
            trim,
            0,
            385 + i * 52,
            160 - i * 30,
            278 + i * 60,
            0,
            403 + i * 52,
          );
        path("#fbc85c", 0, 211, 144, 65, 16, 218, 63, 222, 0, 325);
      });
      break;
    case "MI":
      gradient([0, "#022769"], [0.45, "#025aca"], [1, "#032f91"]);
      for (let j = -1; j < 14; j++)
        for (let i = -1; i < 10; i++) {
          const x = i * 61 + (j % 2) * 30,
            y = j * 41;
          path(
            "#4ca9ff42",
            x,
            y + 30,
            x + 14,
            y,
            x + 30,
            y + 15,
            x + 47,
            y,
            x + 61,
            y + 30,
            x + 45,
            y + 13,
            x + 30,
            y + 27,
            x + 15,
            y + 13,
          );
        }
      mirror(() => {
        for (let i = 0; i < 4; i++) {
          c.strokeStyle = i === 0 ? trim : "#fbd482a6";
          c.lineWidth = i === 0 ? 11 : 4;
          c.beginPath();
          c.moveTo(220 - i * 20, -4);
          c.bezierCurveTo(-1, 70, 165 - i * 18, 361, -10, 520 - i * 38);
          c.stroke();
        }
      });
      break;
    case "CSK":
      gradient([0, "#ffc715"], [0.33, "#ffe71b"], [1, "#ffcb00"]);
      for (let i = 0; i < 16; i++) {
        const y = i * 38;
        path(
          "#ff9d094a",
          0,
          y,
          126,
          y + 31,
          280,
          y - 35,
          490,
          y + 56,
          282,
          y - 20,
          124,
          y + 48,
        );
      }
      mirror(() => {
        path(trim, 0, 0, 198, 0, 103, 53, 155, 52, 0, 165, 91, 76, 12, 80);
        path("#ff7807", 0, 464, 174, 315, 65, 445, 134, 403, 46, 512, 0, 512);
        path("#0a60bf", 0, 506, 87, 402, 0, 460);
        path("#ffa201", 0, 312, 135, 222, 0, 335);
      });
      break;
    case "RR":
      gradient(
        [0, "#071d4e"],
        [0.23, "#122961"],
        [0.48, "#da407f"],
        [0.73, "#ff58a6"],
        [1, "#f02781"],
      );
      for (let i = 0; i < 14; i++)
        for (let j = 0; j < 13; j++) {
          const x = 44 * j + (i % 2) * 22,
            y = 38 * i;
          c.strokeStyle = "#ffc3dd38";
          c.lineWidth = 3;
          c.beginPath();
          c.arc(x, y, 22, Math.PI, 2 * Math.PI);
          c.stroke();
          path("#ffc0d533", x - 6, y - 2, x, y - 15, x + 6, y - 2);
        }
      mirror(() => {
        path(shoulder, 0, 0, 131, 0, 64, 245, 90, 512, 0, 512);
        path(trim, 87, 512, 61, 238, 133, 0, 72, 233, 94, 512);
      });
      break;
    case "SRH":
      gradient([0, "#ff4d0a"], [0.35, "#ff831b"], [1, "#ff4908"]);
      mirror(() => {
        path(shoulder, 0, 0, 175, 0, 74, 74, 126, 60, 0, 214);
        for (let i = 0; i < 6; i++) {
          const x = i * 40;
          path(
            i % 2 ? "#491d1875" : "#201921",
            x - 50,
            512,
            x + 17,
            340 + i * 17,
            x + 9,
            355 + i * 15,
            x + 62,
            235 + i * 32,
            x + 22,
            338 + i * 20,
            x + 41,
            321 + i * 20,
            x - 10,
            512,
          );
          path("#ffb32a", x - 32, 513, x + 24, 385 + i * 15, x - 23, 512);
        }
        path(shoulder, 0, 454, 56, 326, 37, 322, 116, 144, 13, 286, 0, 278);
      });
      break;
    case "DC":
      gradient(
        [0, "#08269a"],
        [0.44, "#125de3"],
        [0.68, "#1748ad"],
        [1, "#e71937"],
      );
      mirror(() => {
        path(trim, 0, 0, 157, 0, 45, 90, 0, 82);
        for (let i = 0; i < 8; i++) {
          const y = 112 + i * 52;
          path(
            i < 3 ? "#46adff88" : "#f62a46",
            0,
            y,
            103,
            y + 35,
            88,
            y + 41,
            220 - i * 10,
            y + 82,
            84,
            y + 65,
            0,
            y + 39,
          );
          path("#061c60aa", 0, y + 15, 135, y + 58, 0, y + 32);
        }
      });
      break;
    case "PBKS":
      gradient([0, "#ef1536"], [0.5, "#e50f2b"], [1, "#ad092e"]);
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 8; j++) {
          let x = i * 70 + (j % 2) * 35,
            y = j * 77;
          path("#8c002833", x, y - 76, x + 35, y, x, y + 76, x - 35, y);
          path("#ff816329", x, y - 76, x, y, x - 35, y);
        }
      mirror(() => {
        path(trim, 0, 0, 170, 0, 75, 133, 0, 238);
        path(shoulder, 0, 0, 156, 0, 55, 142, 0, 219);
        path("#fbb759", 0, 512, 102, 341, 53, 470, 110, 407, 60, 512);
      });
      break;
    case "LSG":
      for (let i = -1; i <= 5; i++) {
        const x = 256 + i * 108 - 27;
        c.fillStyle = shoulder;
        c.fillRect(x, 0, 54, 512);
        c.fillStyle = "#3b67d8";
        c.fillRect(x + 12, 0, 4, 512);
        c.fillStyle = "#ffb840bb";
        c.fillRect(x - 3, 0, 3, 512);
        c.fillRect(x + 54, 0, 3, 512);
      }
      mirror(() => {
        path(shoulder, 0, 0, 189, 0, 0, 113);
        path(trim, 0, 113, 189, 0, 0, 127);
      });
      break;
    case "GT":
      gradient([0, "#0c192e"], [0.54, "#172f50"], [1, "#091529"]);
      for (let i = -6; i < 9; i++) {
        const x = i * 77;
        path(
          "#5c8fb32f",
          x,
          0,
          x + 142,
          270,
          x + 93,
          255,
          x + 262,
          512,
          x + 143,
          297,
          x + 191,
          310,
        );
      }
      mirror(() => {
        path(trim, 0, 0, 200, 0, 97, 51, 81, 172, 63, 111, 0, 290);
        path(shoulder, 0, 32, 128, 6, 90, 32, 64, 96, 0, 242);
        path(
          "#6dc6e9",
          0,
          445,
          134,
          230,
          87,
          355,
          119,
          331,
          27,
          512,
          66,
          378,
          37,
          404,
        );
        path(trim, 15, 512, 122, 345, 52, 506);
      });
      break;
  }
  // Subtle seam shading and woven thread, independent of the stadium lighting.
  const shade = c.createLinearGradient(0, 0, 512, 0);
  for (const [x, v] of [
    [0, "#02061866"],
    [0.34, "#00000000"],
    [0.6, "#ffffff0b"],
    [1, "#02061766"],
  ])
    shade.addColorStop(x, v);
  c.fillStyle = shade;
  c.fillRect(0, 0, 512, 512);
  if (c.canvas.width >= 512) {
    c.fillStyle = "#02061818";
    for (let y = 0; y < 512; y += 5)
      for (let x = 0; x < 512; x += 6) c.fillRect(x + (y % 2) * 3, y, 2, 2);
  }
  function print(value, x, y, size, w, col, italic = false) {
    c.font = (italic ? "italic " : "") + "900 " + size + "px Arial, sans-serif";
    c.textAlign = "center";
    c.lineJoin = "round";
    c.lineWidth = Math.max(2, size * 0.048);
    c.strokeStyle = code === "CSK" || code === "SRH" ? "#ffdf7b" : "#071536";
    c.fillStyle = col;
    c.strokeText(value, x, y, w);
    c.fillText(value, x, y, w);
  }
  if (name) {
    print(name, 256, 147, 77, 292, ink);
    print(String(number), 256, 373, 246, 223, ink);
    print(code, 256, 447, 36, 114, ink, true);
  } else {
    path(trim, 183, 0, 256, 53, 329, 0, 310, 0, 256, 38, 202, 0);
    path(shoulder, 202, 0, 256, 38, 310, 0);
    print("BA", 176, 134, 34, 52, ink, true);
    // Original chest patch built from the club abbreviation.
    path(trim, 296, 91, 369, 91, 363, 134, 333, 153, 302, 134);
    path("#091933", 301, 96, 364, 96, 358, 131, 333, 147, 307, 131);
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.font = "900 23px Arial, sans-serif";
    c.fillText(code, 333, 127, 53);
    print(code, 256, 266, 102, 265, ink, true);
    print(city, 256, 310, 29, 205, ink);
  }
  c.restore();
}

const swatches = new Map();
export function swatch(kit) {
  if (swatches.has(kit.code)) return swatches.get(kit.code);
  const el = document.createElement("canvas");
  el.width = 240;
  el.height = 222;
  const c = el.getContext("2d");
  c.scale(0.5, 0.5);
  const shape = new Path2D(
    "M169 12 Q240 45 311 12 L396 47 Q415 58 422 84 L466 195 L382 226 L365 179 L375 420 Q240 442 105 420 L115 179 L98 226 L14 195 L58 84 Q65 58 84 47 Z",
  );
  c.save();
  c.clip(shape);
  c.fillStyle = kit.shoulder;
  c.fillRect(0, 0, 480, 444);
  c.save();
  c.translate(88, 10);
  c.scale(304 / 512, 420 / 512);
  jerseyPanel(c, kit);
  c.restore();
  for (let i = 0; i < 2; i++) {
    c.fillStyle = kit.shoulder;
    c.fill(new Path2D("M87 44 L130 198 L88 252 L0 191 L40 51 Z"));
    c.fillStyle = kit.trim;
    c.fill(new Path2D("M3 172 L112 211 L109 222 L3 186 Z"));
    c.strokeStyle = "#ffffff40";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(85, 42);
    c.lineTo(125, 191);
    c.stroke();
    c.translate(480, 0);
    c.scale(-1, 1);
  }
  c.fillStyle = "#0a152b";
  c.beginPath();
  c.ellipse(240, 3, 69, 41, 0, 0, Math.PI);
  c.fill();
  c.strokeStyle = kit.trim;
  c.lineWidth = 9;
  c.stroke();
  c.restore();
  c.strokeStyle = "#ffffff55";
  c.lineWidth = 2;
  c.stroke(shape);
  const url = el.toDataURL();
  swatches.set(kit.code, url);
  return url;
}
