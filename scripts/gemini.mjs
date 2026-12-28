import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { mkdirSync, appendFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { stripVTControlCharacters } from "node:util";
import { fileURLToPath } from "node:url";

const dir = join(process.env.LOCALAPPDATA || homedir(), "ARMHC", "Gemini");
mkdirSync(dir, { recursive: true });
const file = join(dir, "izleme.txt");
const [mode, prompt, model = "gemini-4-neon-medium"] = process.argv.slice(2);

function write(text) {
  const safe = stripVTControlCharacters(String(text)).replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "");
  appendFileSync(file, safe);
}

if (mode === "watch") {
  process.title = "ARMHC | Gemini";
  console.log("ARMHC   /   GEMINI     •     Canlı görev takibi");
  console.log("Yeni görevler otomatik görünür. Kapatmak için Ctrl+C.\n");
  let seen = 0;
  function refresh() {
    if (!existsSync(file)) return;
    const text = readFileSync(file, "utf8");
    if (text.length < seen) seen = 0;
    const start = seen || Math.max(0, text.lastIndexOf("━━ ARMHC"));
    process.stdout.write(text.slice(start));
    seen = text.length;
  }
  refresh();
  setInterval(refresh, 350);
} else if (mode === "review" && prompt && /^gemini-[a-z0-9-]+$/.test(model)) {
  const now = () => new Date().toLocaleString("tr-TR");
  write("\n━━ ARMHC  •  " + now() + "  •  " + model + "\n\nCodex → Gemini\n" + prompt + "\n\nBağlanıyor…\n");
  const cli = spawn("agy", ["-p", prompt, "--mode", "plan", "--model", model,
    "--output-format", "stream-json", "--print-timeout", "180s"], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    windowsHide: true, stdio: ["ignore", "pipe", "inherit"]
  });
  let answer = "", result, id;
  const tools = new Set();
  cli.on("error", error => write("Başlatılamadı: " + error.message + "\n"));
  const closed = new Promise(resolve => cli.once("close", resolve));
  for await (const line of createInterface({ input: cli.stdout })) {
    let event;
    try { event = JSON.parse(line); } catch { continue; }
    const step = event.step_update;
    if (event.init) {
      id = event.init.conversation_id;
      write("Gemini çalışıyor…\n");
    }
    if (step?.tool_name && !tools.has(step.step_index)) {
      tools.add(step.step_index);
      write("Araç  ·  " + step.tool_name + "\n");
    }
    if (step?.step_type === "agent_response" && step.text_delta) {
      if (!answer) write("\nGemini\n");
      answer += step.text_delta;
      write(step.text_delta);
    }
    if (event.result) result = event.result;
  }
  const code = await closed;
  if (result?.response && result.response.trim() !== answer.trim()) {
    write("\nGemini\n" + result.response);
  }
  id = result?.conversation_id || id;
  const ok = code === 0 && result?.status === "SUCCESS";
  write("\n\n" + (ok ? "Tamamlandı" : "Görev tamamlanamadı") + "  •  " + now() + "\n");
  if (id) write("Sohbeti açmak için   agy --conversation " + id + "\n");
  write("Yeni görev bekleniyor…\n");
  console.log(JSON.stringify(result ?? {status:"ERROR", conversation_id:id}));
  process.exitCode = ok ? 0 : 1;
} else {
  throw new Error("node scripts/gemini.mjs watch | review <görev> [model]");
}
