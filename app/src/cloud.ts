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
  const label = () => {
    button.textContent = active ? "Desconectar nuvem" : "☁️ Conectar com Google";
    button.disabled = busy;
  };
  function remember() {
    localStorage.setItem(key, JSON.stringify({uid, version, farm: state.farmId}));
  }
  document.getElementById("options")!.addEventListener("toggle", () => {
    if (navigator.onLine) void Promise.all(["app","auth","firestore"].map(sdk)).catch(() => {});
  });
  async function sync(manual = false) {
    if (busy || (!manual && !active)) return;
    if (!navigator.onLine) {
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
          if (confirm("Abrir a fazenda da nuvem (dia " + other.day + ")? A atual (dia " + state.day + ") ficará guardada neste aparelho. Cancele para manter a atual.")) {
            localStorage.setItem(key + "-backup-" + state.farmId, JSON.stringify(state));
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
        version++;
        last = raw;
        remember();
      }
      active = true;
      status.textContent = "☁️ Sincronizado · " + auth.currentUser.email;
    } catch (e: any) {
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
    localStorage.removeItem(key);
    active = false;
    label();
    status.textContent = "A fazenda continua neste aparelho.";
    await api.signOut(auth);
  };
  try {
    const link = JSON.parse(localStorage.getItem(key) || "null");
    if (link?.farm === state.farmId && link.uid && Number.isSafeInteger(link.version)) {
      uid = link.uid;
      version = link.version;
      active = true;
    }
  } catch { /* Local only */ }
  label();
  void sync();
  document.getElementById("saveNow")!.addEventListener("click", () => void sync());
  setInterval(() => void sync(), 30000);
  window.addEventListener("online", () => void sync());
  document.addEventListener("visibilitychange", () => void sync());
}
