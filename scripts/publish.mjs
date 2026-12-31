import { cp, readFile, writeFile } from "node:fs/promises";
await writeFile(
  "index.html",
  (await readFile("dist/index.html", "utf8")).replaceAll(
    "./assets/",
    "./dist/assets/",
  ),
);
await cp("app/public", ".", { recursive: true });
