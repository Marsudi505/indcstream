import { spawn, execSync } from "node:child_process";

process.env.TZ = "Asia/Jakarta";

try {
  execSync("pm2 describe vidlify-dashboard >/dev/null 2>&1 || pm2 start /home/container/server.js --name vidlify-dashboard", {
    stdio: "inherit",
    cwd: "/home/container"
  });
} catch (err) {
  console.error("[run.js] PM2 start warning:", err.message);
}

const colorPrompt = "\\[\\033[1;36m\\]XMPanels@client\\[\\033[0m\\]:\\w\\$ ";
const child = spawn("bash", ["-c", `
  export USER="WWW.XMPANELS.DE";
  export HOME="/home/container";
  export PS1="${colorPrompt}";
  bash --noprofile --norc
`], { stdio: "inherit" });

child.on("error", (err) => console.error("Error starting bash:", err.message));
