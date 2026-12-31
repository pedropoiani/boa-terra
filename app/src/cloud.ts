import { parse, save } from "./storage";
import type { FarmState } from "./types";

const sdk = (name: string) => {
  const url = "https://www.gstatic.com/firebasejs/13.5.1/firebase-" + name + ".js";
  return import(/* @vite-ignore */ url);
};

export function cloud(state: FarmState) {
  const button = document.createElement("button");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  document.getElementById("saveNow")!.after(button, status);
  const key = "boaTerraV1-cloud";
  let active = false, busy = false, last = "", version = 0;
  let auth: any, api: any, db: any, fs: any, uid = "";
  const badge = document.getElementById("syncBadge")!;
  let sent = 0, failed = false, watching = false;
  const history = document.createElement("small");
  status.after(history);
  badge.onclick = () => {
    document.getElementById("settings")!.click();
    button.scrollIntoView({block:"center"});
    if (active) void sync(); else if (!busy) status.textContent = "Conecte o Google para sincronizar.";
  };
  function show() {
    const offline = !navigator.onLine;
    const pending = active && last !== JSON.stringify(state);
    const time = sent ? new Date(sent).toLocaleTimeString("pt-BR", {hour:"2-digit",minute:"2-digit"}) : "";
    badge.textContent = "☁️ " + (offline ? "Offline" : busy ? "Sincronizando" :
      failed ? "Atenção" : !active ? "Desconectado" : pending ? "Pendente" : "✓ " + time);
    badge.dataset.alert = String(offline || failed || (!active && !busy));
    history.textContent = sent ? "Último envio confirmado em " + new Date(sent).toLocaleString("pt-BR") : "Nenhum envio confirmado para esta partida.";
  }
  const summary = (f: FarmState) => "dia " + f.day + " · " + f.money + " moedas";
  const prefix = key + "-backup-";
  function backup() {
    localStorage.setItem(prefix + state.farmId + "-" + Date.now(), JSON.stringify(state));
  }
  try {
    for (const name of Object.keys(localStorage).filter(k => k.startsWith(prefix))) {
      const copy = parse(localStorage.getItem(name));
      if (!copy) continue;
      const restore = document.createElement("button");
      restore.textContent = "Recuperar cópia · " + summary(copy);
      restore.onclick = () => {
        if (busy || !confirm("Abrir " + summary(copy) + " no lugar de " + summary(state) + "? A sincronização ficará pausada.")) return;
        try {
          backup();
          localStorage.removeItem(key);
          active = false;
          if (!save(copy)) throw Error();
          location.reload();
        } catch { status.textContent = "Falha ao guardar a partida. Libere espaço e tente de novo."; show(); }
      };
      history.after(restore);
    }
  } catch { /* Armazenamento indisponível */ }
  const label = () => {
    show();
    button.textContent = active ? "Desconectar nuvem" : "☁️ Conectar com Google";
    button.disabled = busy;
  };
  function remember() {
    localStorage.setItem(key, JSON.stringify({uid, version, sent, farm: state.farmId}));
  }
  document.getElementById("options")!.addEventListener("toggle", () => {
    if (navigator.onLine) void Promise.all(["app","auth","firestore"].map(sdk)).catch(() => {});
  });
  async function sync(manual = false) {
    if (busy || (!manual && !active)) return;
    if (!navigator.onLine) {
      show();
      status.textContent = "Offline · progresso local";
      return;
    }
    busy = true;
    status.textContent = manual ? "Conectando ao Google…" : "Sincronizando…";
    label();
    try {
      if (!auth) {
        const [app, google, store] = await Promise.all([sdk("app"), sdk("auth"), sdk("firestore")]);
        const client = app.initializeApp({
          apiKey: "AIzaSyDVU8Z5pEtX87jV2rx8GAiLMZNUWYeIoaM",
          authDomain: "boa-terra-dd04e.firebaseapp.com",
          projectId: "boa-terra-dd04e",
          storageBucket: "boa-terra-dd04e.firebasestorage.app",
          messagingSenderId: "26330085515",
          appId: "1:26330085515:web:c0786b73dc2d963326fc8e"
        });
        api = google;
        fs = store;
        db = fs.getFirestore(client);
        auth = api.getAuth(client);
        await auth.authStateReady();
      }
      if (!watching) {
        watching = true;
        api.onAuthStateChanged(auth, (user: any) => {
          if (active && user?.uid !== uid) {
            active = false;
            status.textContent = "Conta desconectada. Reconecte para enviar seu progresso.";
            label();
          }
        });
      }
      if (manual) {
        const provider = new api.GoogleAuthProvider();
        provider.setCustomParameters({prompt:"select_account"});
        uid = (await api.signInWithPopup(auth, provider)).user.uid;
      }
      if (!manual && JSON.parse(localStorage.getItem(key) || "null")?.uid !== uid) { active = false; return; }
      if (!uid || auth.currentUser?.uid !== uid) throw Error("account");
      const ref = fs.doc(db, "farms", uid);
      if (manual) {
        const snap = await fs.getDocFromServer(ref);
        version = 0;
        if (snap.exists()) {
          const data = snap.data();
          const other = parse(data.save);
          if (!other || !Number.isSafeInteger(data.version)) throw Error("invalid");
          version = data.version;
          const older = other.day < state.day;
          if (confirm((older ? "⚠ A nuvem está atrasada! " : "") +
            "Google (" + auth.currentUser.email + ") " + summary(other) +
            ". Neste aparelho " + summary(state) + ". Abrir a nuvem? Cancele para manter a local.")) {
            if (older && !confirm("Voltar do dia " + state.day + " para o dia " + other.day + "?")) {
              status.textContent = "Mantida a partida local."; return;
            }
            backup();
            localStorage.setItem(key, JSON.stringify({uid, version, farm: other.farmId}));
            if (!save(other)) { localStorage.removeItem(key); throw Error("storage"); }
            location.reload();
            return;
          }
          if (!confirm("Substituir a fazenda da nuvem pela deste aparelho?")) { status.textContent = "Mantida a partida local."; return; }
        } else if (!confirm("Salvar a fazenda atual na conta " + auth.currentUser.email + "?")) { status.textContent = "Mantida a partida local."; return; }
        last = "";
      }
      const raw = JSON.stringify(state);
      if (raw !== last) {
        status.textContent = "Sincronizando…";
        if (!parse(raw)) throw Error("invalid");
        await fs.runTransaction(db, async (tx: any) => {
          const remote = await tx.get(ref);
          if ((remote.exists() ? remote.data().version : 0) !== version)
            throw Error("conflict");
          tx.set(ref, {save: raw, version: version + 1, updated: fs.serverTimestamp()});
        });
        if (auth.currentUser?.uid !== uid || (!manual && !active)) throw Error("account");
        version++;
        sent = Date.now();
        last = raw;
        remember();
      }
      failed = false;
      active = true;
      status.textContent = (raw === JSON.stringify(state) ? "☁️ Sincronizado · " : "Envio pendente · ") + auth.currentUser.email;
    } catch (e: any) {
      failed = true;
      const conflict = e.message === "conflict";
      if (conflict || e.message === "account") {
        active = false;
        localStorage.removeItem(key);
      }
      status.textContent = conflict ? "Outra partida na nuvem. Reconecte para escolher." :
        "Sem sincronização · " + (e.code || e.message || "tente novamente");
    } finally { busy = false; label(); }
  }
  button.onclick = async () => {
    if (!active) return sync(true);
    if (!confirm("Desconectar o Google e pausar os envios?")) return;
    localStorage.removeItem(key);
    active = false;
    sent = 0;
    label();
    status.textContent = "A fazenda continua neste aparelho.";
    await api.signOut(auth);
  };
  try {
    const link = JSON.parse(localStorage.getItem(key) || "null");
    if (link?.farm === state.farmId && link.uid && Number.isSafeInteger(link.version)) {
      uid = link.uid;
      version = link.version;
      sent = Number(link.sent) || 0;
      active = true;
    }
  } catch { /* Local only */ }
  label();
  void sync();
  document.getElementById("saveNow")!.addEventListener("click", () => void sync());
  setInterval(() => void sync(), 15000);
  setInterval(show, 2000);
  window.addEventListener("offline", () => { status.textContent = "Offline · envio pausado"; show(); });
  window.addEventListener("pagehide", () => void sync());
  window.addEventListener("online", () => void sync());
  document.addEventListener("visibilitychange", () => void sync());
}
