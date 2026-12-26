const output = document.getElementById("output");
const statusEl = document.getElementById("status");
const copyBtn = document.getElementById("copy-curl");

let lastCurl = "";

async function call(url, label) {
  lastCurl = `curl -s "${url}" | jq`;
  statusEl.textContent = "fetching…";
  try {
    const res = await fetch(url);
    const data = await res.json();
    output.textContent = JSON.stringify(data, null, 2);
    statusEl.textContent = `${res.status} ${res.statusText} — ${label}`;
  } catch (err) {
    output.textContent = String(err);
    statusEl.textContent = "error";
  }
}

document.querySelectorAll("button[data-action]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const origin = window.location.origin;
    const action = btn.dataset.action;
    if (action === "random") {
      const count = document.getElementById("count").value || 1;
      call(`${origin}/api/facts/random?count=${count}`, "random");
    } else if (action === "list") {
      const limit = document.getElementById("limit").value || 25;
      call(`${origin}/api/facts?limit=${limit}`, "list");
    } else if (action === "health") {
      call(`${origin}/health`, "health");
    } else if (action === "by-id") {
      const id = document.getElementById("fact-id").value.trim();
      call(`${origin}/api/facts/${encodeURIComponent(id)}`, "by-id");
    }
  });
});

copyBtn.addEventListener("click", async () => {
  if (!lastCurl) return;
  try {
    await navigator.clipboard.writeText(lastCurl);
    statusEl.textContent = "curl copied";
  } catch {
    statusEl.textContent = `copy failed — ${lastCurl}`;
  }
});
