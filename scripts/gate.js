import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const temp = mkdtempSync(join(tmpdir(), "money-intelligence-"))
try {
  const [pack] = JSON.parse(execFileSync("npm", [
    "pack", "--json", "--ignore-scripts", "--pack-destination", temp
  ], { encoding: "utf8" }))
  assert.deepEqual(pack.files.map(file => file.path).sort(), [
    "LICENSE", "README.md", "index.d.ts", "index.js", "package.json"
  ])
  assert.equal(pack.name, "@billiecashai/money-intelligence")
  writeFileSync(join(temp, "package.json"), '{"private":true,"type":"module"}')
  execFileSync("npm", [
    "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "./" + pack.filename
  ], { cwd: temp, stdio: "inherit" })
  copyFileSync("examples/website-flipper.js", join(temp, "demo.js"))
  const html = execFileSync(process.execPath, [
    "--permission", "--allow-fs-read=.", "demo.js"
  ], { cwd: temp, encoding: "utf8" })
  assert.match(html, /href="https:\/\/harbor.example\/book">Book an appointment/)
  console.log("Verified five package files and the offline demo")
} finally {
  rmSync(temp, { recursive: true, force: true })
}
