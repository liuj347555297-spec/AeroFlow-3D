import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

async function scan(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "i18n") await scan(file);
    } else if (/\.(js|css)$/.test(entry.name)) {
      const source = await readFile(file, "utf8");
      source.split(/\r?\n/).forEach((line, i) => {
        if (/[\u3400-\u9fff\ufffd]/u.test(line)) {
          console.error(
            `${file}:${i + 1}: unexpected localized text or replacement character`,
          );
          process.exitCode = 1;
        }
      });
    }
  }
}
await scan("src");
if (!process.exitCode) console.log("i18n check passed");
