import type { Lookup } from "./types";

interface InstallRequest extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function mobile($: Lookup) {
  const options = $("options") as HTMLDialogElement;
  const install = $("install") as HTMLButtonElement;
  const help = (text: string) => ($("help").textContent = text);
  const standalone = matchMedia("(display-mode: standalone)");
  let request: InstallRequest | undefined;
  let installed =
    standalone.matches ||
    !!(navigator as Navigator & { standalone?: boolean }).standalone;
  const refresh = () => {
    $("fullscreen").textContent = document.fullscreenElement
      ? "Sair da tela cheia"
      : "Tela cheia";
    install.hidden = installed;
  };
  $("settings").onclick = () => {
    help("");
    refresh();
    options.showModal();
  };
  $("resume").onclick = () => options.close();
  document.addEventListener("fullscreenchange", refresh);
  $("fullscreen").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      options.close();
    } catch {
      help(
        "Tela cheia indisponível neste navegador. Abra o jogo pela Tela de Início para jogar sem a barra de endereço.",
      );
    }
  };
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    request = e as InstallRequest;
    refresh();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    request = undefined;
    refresh();
    help("Boa Terra instalado!");
  });
  install.onclick = async () => {
    if (request) {
      const pending = request;
      request = undefined;
      try {
        await pending.prompt();
        if ((await pending.userChoice).outcome === "accepted") return;
      } catch {
        /* O navegador pode invalidar a solicitação. */
      }
    }
    const apple =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    help(
      apple
        ? "No Safari, toque em Compartilhar → Adicionar à Tela de Início. Ative Abrir como App da Web e confirme."
        : "No Chrome do Android, toque em ⋮ → Adicionar à tela inicial → Instalar ou Criar atalho. Se estiver dentro de outro app, abra o link no Chrome.",
    );
  };
  $("buy").addEventListener("click", () => options.close());
}
