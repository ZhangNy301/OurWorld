import { build } from "esbuild";
import { readFileSync as read, writeFileSync as write } from "node:fs";
const html = read("public/index.html", "utf8");
const { outputFiles } = await build({
  entryPoints: ["public/app.js"],
  bundle: true,
  format: "iife",
  minify: true,
  write: false,
  legalComments: "inline",
});
write(
  "OurWorld.html",
  html
    .replace(
      /<link rel="stylesheet"[^>]+>/,
      () => "<style>" + read("public/style.css", "utf8") + "</style>",
    )
    .replace(
      /<script type="importmap">[\s\S]*?<\/body>/,
      () =>
        "<script>window.OURWORLD_DEMO=true;" +
        outputFiles[0].text +
        "</script></body>",
    )
    .replace(
      "</html>",
      () =>
        "<!-- " + read("node_modules/three/LICENSE", "utf8") + " -->\n</html>",
    ),
);
