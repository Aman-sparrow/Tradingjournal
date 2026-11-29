
/* TradeLedger Firebase Cloud Sync */
(() => {
  "use strict";

  const firebaseConfig = {
    apiKey: "AIzaSyBLrC3HpDaolZdw7xdXgfqg-I9g1wVZxYzs",
    authDomain: "trade-journal-6a88c.firebaseapp.com",
    projectId: "trade-journal-6a88c",
    storageBucket: "trade-journal-6a88c.firebasestorage.app",
    messagingSenderId: "1096939721346",
    appId: "1:1096939721346:web:5b2f1cd7840fea1c255a9b"
  };

  const COLLECTION = "trades";
  const $ = id => document.getElementById(id);
  const state = {
    db: null,
    trades: [],
    docs: [],
    profiles: ["Aman"],
    currentProfile: "Aman",
    selectedMonth: "ALL",
    search: "",
    ready: false
  };

  const today = () => new Date().toISOString().slice(0, 10);
  const number = v => Number.isFinite(Number(v)) ? Number(v) : 0;

  function status(message, good = false) {
    let el = $("cloudStatus");
    if (!el) {
      el = document.createElement("span");
      el.id = "cloudStatus";
      el.style.cssText = "font-size:12px;padding:8px;color:#ffc45c";
      document.querySelector("header .actions")?.prepend(el);
    }
    el.textContent = message;
    el.style.color = good ? "#20d6a0" : "#ffc45c";
  }

  function notify(message) {
    const el = $("toast");
    if (!el) return;
    el.textContent = message;
    el.style.display = "block";
    setTimeout(() => el.style.display = "none", 3000);
  }

  function normalize(data, id) {
    return {
      id: id || data.id || crypto.randomUUID(),
      traderName: String(data.traderName || data.person || "Aman"),
      date: String(data.date || data.tradeDate || today()).slice(0, 10),
      index: String(data.index || "NIFTY"),
      optionType: String(data.optionType || data.type || "CE").toUpperCase(),
      entry: number(data.entry),
      sl: number(data.sl),
      target: number(data.target),
      status: String(data.status || "RUNNING").toUpperCase(),
      exitPrice: data.exitPrice === "" || data.exitPrice == null ? "" : number(data.exitPrice),
      remarks: String(data.remarks || ""),
      createdAt: data.createdAt || Date.now(),
      updatedAt: Date.now()
    };
  }

  const collection = () => state.db.collection(COLLECTION);
  const risk = t => Math.abs(t.entry - t.sl);
  const reward = t => Math.abs(t.target - t.entry);
  const rr = t => risk(t) ? reward(t) / risk(t) : 0;

  function points(t) {
    if (t.status === "TARGET HIT") return reward(t);
    if (t.status === "SL HIT") return -risk(t);
    if (t.status === "MANUAL EXIT" && t.exitPrice !== "") {
      const difference = number(t.exitPrice) - t.entry;
      return t.optionType === "PE" ? -difference : difference;
    }
    return 0;
  }

  function visibleTrades() {
    return state.trades
      .filter(t => t.traderName === state.currentProfile)
      .filter(t => state.selectedMonth === "ALL" || t.date.slice(0, 7) === state.selectedMonth)
      .filter(t => !state.search ||
        `${t.index} ${t.optionType} ${t.status} ${t.remarks} ${t.date}`
          .toLowerCase().includes(state.search.toLowerCase()))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  function updateProfiles() {
    const names = new Set(["Aman", ...state.profiles]);
    state.trades.forEach(t => names.add(t.traderName));
    state.profiles = [...names].sort();

    if (!state.profiles.includes(state.currentProfile)) {
      state.currentProfile = "Aman";
    }

    const select = $("profileSelect");
    if (select) {
      select.innerHTML = state.profiles.map(n =>
        `<option value="${n.replace(/"/g, "&quot;")}">${n}</option>`
      ).join("");
      select.value = state.currentProfile;
    }
  }

  function updateMonths() {
    const select = $("monthSelect");
    if (!select) return;

    const months = [...new Set(state.trades
      .filter(t => t.traderName === state.currentProfile)
      .map(t => t.date.slice(0, 7)))].sort().reverse();

    select.innerHTML = '<option value="ALL">All months</option>' +
      months.map(m => {
        const d = new Date(m + "-01T00:00:00");
        return `<option value="${m}">${d.toLocaleDateString("en-IN", {
          month: "long", year: "numeric"
        })}</option>`;
      }).join("");

    if (!months.includes(state.selectedMonth)) state.selectedMonth = "ALL";
    select.value = state.selectedMonth;
  }

  function render() {
    updateProfiles();
    updateMonths();

    const trades = visibleTrades();
    const targets = trades.filter(t => t.status === "TARGET HIT").length;
    const sls = trades.filter(t => t.status === "SL HIT").length;
    const manual = trades.filter(t => t.status === "MANUAL EXIT").length;
    const running = trades.filter(t => t.status === "RUNNING").length;
    const closed = trades.filter(t => t.status !== "RUNNING");
    const net = trades.reduce((s, t) => s + points(t), 0);

    if ($("dashboardTitle")) $("dashboardTitle").textContent =
      state.currentProfile + "'s trading performance";
    if ($("todayLabel")) $("todayLabel").textContent =
      new Date().toLocaleDateString("en-IN");

    if ($("totalTrades")) $("totalTrades").textContent = trades.length;
    if ($("winRate")) $("winRate").textContent =
      closed.length ? (targets / closed.length * 100).toFixed(1) + "%" : "—";
    if ($("winHint")) $("winHint").textContent =
      targets + " wins from " + closed.length + " closed trades";
    if ($("targetHits")) $("targetHits").textContent = targets;
    if ($("slHits")) $("slHits").textContent = sls;
    if ($("netPoints")) {
      $("netPoints").textContent = (net > 0 ? "+" : "") + net.toFixed(2);
      $("netPoints").className = "value " + (net >= 0 ? "green" : "red");
    }
    if ($("avgRR")) $("avgRR").textContent = trades.length
      ? (trades.reduce((s, t) => s + rr(t), 0) / trades.length).toFixed(2) + ":1" : "—";
    if ($("runningTrades")) $("runningTrades").textContent = running;
    if ($("manualExits")) $("manualExits").textContent = manual;
    if ($("periodSummary")) $("periodSummary").textContent =
      state.selectedMonth === "ALL" ? "Showing all recorded trades" :
      "Showing " + state.selectedMonth;
    if ($("tradeCountLabel")) $("tradeCountLabel").textContent =
      trades.length + " trades for " + state.currentProfile;

    if ($("closedCount")) $("closedCount").textContent = closed.length;
    if ($("donutTargets")) $("donutTargets").textContent = targets;
    if ($("donutSL")) $("donutSL").textContent = sls;
    if ($("donutManual")) $("donutManual").textContent = manual;
    if ($("donutRunning")) $("donutRunning").textContent = running;

    const total = trades.length || 1;
    const a = targets / total * 360;
    const b = (targets + sls) / total * 360;
    const c = (targets + sls + manual) / total * 360;
    if ($("donut")) $("donut").style.background =
      `conic-gradient(#20d6a0 0deg ${a}deg,#ff607d ${a}deg ${b}deg,#6fa7ff ${b}deg ${c}deg,#ffc45c ${c}deg 360deg)`;

    renderChart(trades);
    renderRows(trades);
  }

  function renderChart(trades) {
    const chart = $("performanceChart");
    if (!chart) return;

    const recent = [...trades].slice(0, 10).reverse();
    if (!recent.length) {
      chart.innerHTML = '<div class="empty">No trades in this period yet</div>';
      return;
    }

    const values = recent.map(points);
    const max = Math.max(1, ...values.map(Math.abs));

    chart.innerHTML = recent.map((t, i) => {
      const v = values[i];
      const h = Math.max(3, Math.abs(v) / max * 130);
      return `<div class="bar-wrap">
        <div class="bar ${v < 0 ? "loss" : ""}" style="height:${h}px"></div>
        <span class="bar-label">${t.date.slice(5)}</span>
      </div>`;
    }).join("");
  }

  function renderRows(trades) {
    const body = $("tradeRows");
    if (!body) return;

    if (!trades.length) {
      body.innerHTML = '<tr><td colspan="13" class="empty">No trades found.</td></tr>';
      return;
    }

    body.innerHTML = trades.map((t, i) => {
      const p = points(t);
      const cls = t.status === "TARGET HIT" ? "target" :
        t.status === "SL HIT" ? "sl" :
        t.status === "RUNNING" ? "running" : "manual";

      return `<tr>
        <td>${i + 1}</td><td>${t.date}</td><td>${t.index}</td>
        <td>${t.optionType}</td><td>${t.entry}</td><td>${t.sl}</td>
        <td>${t.target}</td><td>${risk(t).toFixed(2)}</td>
        <td>${reward(t).toFixed(2)}</td><td>${rr(t).toFixed(2)}:1</td>
        <td><span class="pill ${cls}">${t.status}</span></td>
        <td>${p > 0 ? "+" : ""}${p.toFixed(2)}</td>
        <td>
          <button class="smallbtn" data-edit="${t.id}">Edit</button>
          <button class="smallbtn danger" data-delete="${t.id}">Delete</button>
        </td>
      </tr>`;
    }).join("");
  }

  function openModal(t = null) {
    $("tradeForm").reset();
    $("modalTitle").textContent = t ? "Edit trade" : "Add trade";
    $("editId").value = t ? t.id : "";
    $("tradeDate").value = t ? t.date : today();
    $("index").value = t ? t.index : "NIFTY";
    $("optionType").value = t ? t.optionType : "CE";
    $("status").value = t ? t.status : "RUNNING";
    $("entry").value = t ? t.entry : "";
    $("sl").value = t ? t.sl : "";
    $("target").value = t ? t.target : "";
    $("exitPrice").value = t && t.exitPrice !== "" ? t.exitPrice : "";
    $("remarks").value = t ? t.remarks : "";
    $("tradeModal").classList.add("show");
  }

  function closeModal() {
    $("tradeModal").classList.remove("show");
  }

  async function saveTrade(e) {
    e.preventDefault();
    if (!state.ready) return notify("Waiting for cloud connection...");

    const id = $("editId").value;
    const old = id ? state.trades.find(t => t.id === id) : null;

    const t = normalize({
      traderName: state.currentProfile,
      date: $("tradeDate").value,
      index: $("index").value,
      optionType: $("optionType").value,
      status: $("status").value,
      entry: $("entry").value,
      sl: $("sl").value,
      target: $("target").value,
      exitPrice: $("exitPrice").value,
      remarks: $("remarks").value,
      createdAt: old ? old.createdAt : Date.now()
    }, id || undefined);

    try {
      await collection().doc(t.id).set(t, { merge: true });
      closeModal();
      notify("Trade saved to cloud.");
    } catch (err) {
      console.error(err);
      notify("Save failed: " + err.message);
    }
  }

  async function deleteTrade(id) {
    const t = state.trades.find(x => x.id === id);
    if (!t || !confirm("Delete this trade?")) return;
    try {
      await collection().doc(id).delete();
      notify("Trade deleted.");
    } catch (err) {
      notify("Delete failed: " + err.message);
    }
  }

  async function addPerson() {
    const name = prompt("Enter trader name:");
    if (!name || !name.trim()) return;
    const clean = name.trim().slice(0, 40);
    try {
      await collection().doc("profile_" + encodeURIComponent(clean)).set({
        _type: "profile", traderName: clean, createdAt: Date.now()
      });
      state.currentProfile = clean;
      render();
      notify("Profile created.");
    } catch (err) {
      notify("Profile creation failed: " + err.message);
    }
  }

  async function deletePerson() {
    const name = state.currentProfile;
    if (name === "Aman") return notify("Default profile cannot be deleted.");
    if (!confirm("Delete " + name + " and all their trades?")) return;

    try {
      const batch = state.db.batch();
      state.docs.filter(d =>
        d.traderName === name ||
        d.id === "profile_" + encodeURIComponent(name)
      ).forEach(d => batch.delete(collection().doc(d.id)));
      await batch.commit();
      state.currentProfile = "Aman";
      notify("Profile deleted.");
    } catch (err) {
      notify("Delete failed: " + err.message);
    }
  }

  function exportCSV() {
    const cols = ["traderName","date","index","optionType","entry","sl","target","status","exitPrice","remarks"];
    const rows = visibleTrades().map(t =>
      cols.map(k => '"' + String(t[k] ?? "").replace(/"/g, '""') + '"').join(",")
    );
    const csv = [cols.join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], {type:"text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "TradeLedger_" + state.currentProfile + ".csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function parseCSV(text) {
    const rows = [];
    let row = [], cell = "", quoted = false;

    for (let i = 0; i < text.length; i++) {
      const c = text[i], next = text[i + 1];

      if (c === '"' && quoted && next === '"') {
        cell += '"'; i++;
      } else if (c === '"') {
        quoted = !quoted;
      } else if (c === "," && !quoted) {
        row.push(cell); cell = "";
      } else if ((c === "\n" || c === "\r") && !quoted) {
        if (c === "\r" && next === "\n") i++;
        row.push(cell);
        if (row.some(x => x !== "")) rows.push(row);
        row = []; cell = "";
      } else {
        cell += c;
      }
    }

    row.push(cell);
    if (row.some(x => x !== "")) rows.push(row);
    return rows;
  }

  async function importCSV(file) {
    if (!file || !state.ready) return;
    try {
      const rows = parseCSV(await file.text());
      const headers = rows.shift().map(h => h.trim());
      const batch = state.db.batch();
      let count = 0;

      rows.forEach(row => {
        const obj = {};
        headers.forEach((h, i) => obj[h] = row[i] ?? "");
        const t = normalize({
          ...obj,
          traderName: obj.traderName || state.currentProfile
        });
        batch.set(collection().doc(t.id), t);
        count++;
      });

      await batch.commit();
      notify(count + " trades imported.");
    } catch (err) {
      notify("Import failed: " + err.message);
    }
  }

  async function migrateLocalData() {
    const snap = await collection().limit(1).get();
    if (!snap.empty) return;

    const raw = localStorage.getItem("tradeledger_multi_month_v2");
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw);
      let list = [];

      if (Array.isArray(parsed)) {
        list = parsed;
      } else if (Array.isArray(parsed.trades)) {
        list = parsed.trades;
      } else {
        Object.entries(parsed).forEach(([profile, value]) => {
          if (Array.isArray(value)) {
            value.forEach(t => list.push({...t, traderName: t.traderName || profile}));
          } else if (value && Array.isArray(value.trades)) {
            value.trades.forEach(t => list.push({...t, traderName: t.traderName || profile}));
          }
        });
      }

      if (!list.length) return;
      const batch = state.db.batch();
      list.forEach(rawTrade => {
        const t = normalize(rawTrade);
        batch.set(collection().doc(t.id), t);
      });
      await batch.commit();
    } catch (err) {
      console.warn("Local data migration failed:", err);
    }
  }

  function listenToCloud() {
    collection().onSnapshot(snapshot => {
      state.docs = [];
      state.trades = [];
      const profiles = new Set(["Aman"]);

      snapshot.forEach(doc => {
        const data = doc.data() || {};
        const item = {...data, id: doc.id};
        state.docs.push(item);

        if (data._type === "profile") {
          if (data.traderName) profiles.add(data.traderName);
        } else {
          const t = normalize(data, doc.id);
          state.trades.push(t);
          profiles.add(t.traderName);
        }
      });

      state.profiles = [...profiles];
      state.ready = true;
      status("☁ Synced with cloud", true);
      render();
    }, err => {
      console.error("Firestore error:", err);
      state.ready = false;
      status("Cloud error: " + (err.code || err.message));
      notify("Cloud sync error: " + err.message);
    });
  }

  function connectEvents() {
    $("addTradeBtn")?.addEventListener("click", () => openModal());
    $("cancelModal")?.addEventListener("click", closeModal);
    $("tradeModal")?.addEventListener("click", e => {
      if (e.target === $("tradeModal")) closeModal();
    });
    $("tradeForm")?.addEventListener("submit", saveTrade);
    $("addPersonBtn")?.addEventListener("click", addPerson);
    $("deletePersonBtn")?.addEventListener("click", deletePerson);
    $("profileSelect")?.addEventListener("change", e => {
      state.currentProfile = e.target.value;
      state.selectedMonth = "ALL";
      render();
    });
    $("monthSelect")?.addEventListener("change", e => {
      state.selectedMonth = e.target.value;
      render();
    });
    $("searchInput")?.addEventListener("input", e => {
      state.search = e.target.value;
      renderRows(visibleTrades());
    });
    $("exportBtn")?.addEventListener("click", exportCSV);
    $("importBtn")?.addEventListener("click", () => $("fileInput")?.click());
    $("fileInput")?.addEventListener("change", e => {
      importCSV(e.target.files?.[0]);
      e.target.value = "";
    });
    $("tradeRows")?.addEventListener("click", e => {
      const edit = e.target.closest("[data-edit]");
      const del = e.target.closest("[data-delete]");
      if (edit) {
        const t = state.trades.find(x => x.id === edit.dataset.edit);
        if (t) openModal(t);
      }
      if (del) deleteTrade(del.dataset.delete);
    });
  }

  async function init() {
    connectEvents();
    status("Connecting to cloud...");

    try {
      if (!window.firebase) {
        throw new Error("Firebase SDK missing. Check the three Firebase script tags in index.html.");
      }

      if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
      state.db = firebase.firestore();

      await firebase.auth().signInAnonymously();
      await migrateLocalData();
      listenToCloud();
    } catch (err) {
      console.error("Firebase initialization failed:", err);
      status("Cloud connection failed: " + (err.code || err.message));
      notify("Firebase error: " + err.message);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
