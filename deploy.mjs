// @ts-check
import { build } from "esbuild";
import AdmZip from "adm-zip";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const FN = process.env.FN_NAME ?? "app";
const PROFILE = process.env.AWS_PROFILE ?? "at";
const REGION = process.env.AWS_REGION ?? "ap-south-1";

// 1. Compile TS -> single JS file
await build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  outfile: "dist/index.mjs",
});

// 2. Real zip, file at the root
const zip = new AdmZip();
zip.addLocalFile("dist/index.js");
zip.writeZip("dist/function.zip");

// 3. Upload (no shell involved, so no path mangling)
const aws = (...args) =>
  execFileSync("aws", [...args, "--profile", PROFILE, "--region", REGION], {
    stdio: "inherit",
  });

aws(
  "lambda",
  "update-function-code",
  "--function-name",
  FN,
  "--zip-file",
  `fileb://${resolve("dist/function.zip")}`,
  "--query",
  "LastUpdateStatus",
);

// 4. Wait until the new code is live
aws("lambda", "wait", "function-updated", "--function-name", FN);
console.log("Deployed", FN);
