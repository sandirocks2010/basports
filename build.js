import { build } from "esbuild";
import fs from "node:fs";
const read = (p) => fs.readFileSync(p, "utf8");
const bundle = await build({
  entryPoints: ["src/client.js"],
  bundle: true,
  minify: true,
  write: false,
  target: "es2020",
  loader: {
    ".svg": "text",
    ".webp": "dataurl",
    ".mp3": "dataurl",
    ".mp4": "dataurl",
  },
});
let fonts = "";
for (const [name, weight, style, subset = "latin"] of [
  ["barlow", 600, "normal"],
  ["barlow-condensed", 700, "normal"],
  ["barlow-condensed", 900, "italic"],
]) {
  let data = fs
    .readFileSync(
      "node_modules/@fontsource/" +
        name +
        "/files/" +
        name +
        "-" +
        subset +
        "-" +
        weight +
        "-" +
        style +
        ".woff2",
    )
    .toString("base64");
  fonts +=
    "@font-face{font-family:" +
    name +
    ";font-weight:" +
    weight +
    ";font-style:" +
    style +
    ";src:url(data:font/woff2;base64," +
    data +
    ') format("woff2")}';
}
fs.writeFileSync(
  "public/index.html",
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>BA Sports • Cricket 26</title><style>' +
    fonts +
    read("src/style.css") +
    '</style><body><canvas id="stadium"></canvas><main></main><aside id="toast"></aside><script>' +
    bundle.outputFiles[0].text.replaceAll("</script", "<\\/script") +
    "</script></body></html>",
);
await build({
  entryPoints: ["server.js"],
  platform: "node",
  bundle: true,
  format: "cjs",
  external: ["bufferutil", "utf-8-validate"],
  outfile: "host.cjs",
  target: "node22",
});
const credits = [
  "three",
  "lucide",
  "@fontsource/barlow",
  "@fontsource/barlow-condensed",
  "ws",
]
  .map((p) => p + "\n" + read("node_modules/" + p + "/LICENSE"))
  .join("\n\n");
fs.writeFileSync("THIRD-PARTY.txt", credits);
fs.appendFileSync(
  "public/index.html",
  "\n<!--\n" + credits.replace(/--/g, "—") + "\n-->",
);
