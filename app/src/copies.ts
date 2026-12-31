import type { FarmState, Lookup } from "./types";
import { parse, save } from "./storage";

const summary = (s: FarmState) => "dia " + s.day + ", " + s.money + " moedas";
export function copies($: Lookup, s: FarmState) {
  const help = (text: string) => ($("help").textContent = text);
  $("saveNow").onclick = () => {
    const ok = save(s);
    $("saved").textContent = ok ? "✓ Salvo no aparelho" : "Só nesta sessão";
    help(
      ok
        ? "Progresso salvo: " + summary(s) + "."
        : "O navegador não permitiu salvar. Guarde uma cópia em arquivo.",
    );
    // Pede ao navegador para não apagar a partida ao liberar espaço.
    void navigator.storage?.persist?.().catch(() => false);
  };
  $("export").onclick = async () => {
    const name = "boa-terra-dia-" + s.day + ".json";
    const file = new File([JSON.stringify(s)], name, {
      type: "application/json",
    });
    // No celular, a folha de compartilhamento permite escolher onde guardar.
    if (
      matchMedia("(pointer: coarse)").matches &&
      navigator.canShare?.({ files: [file] })
    )
      try {
        await navigator.share({ files: [file] });
        return help("Cópia pronta: " + summary(s) + ".");
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    help("Cópia baixada: " + name);
  };
  const input = $("file") as HTMLInputElement;
  $("import").onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    const next = parse(await file.text().catch(() => null));
    input.value = "";
    if (!next)
      return help("Este arquivo não é uma partida válida. Nada foi alterado.");
    if (
      !confirm(
        "Trocar a partida atual (" +
          summary(s) +
          ") pela cópia (" +
          summary(next) +
          ")?",
      )
    )
      return;
    if (save(next)) location.reload();
    else help("O navegador não permitiu salvar. Nada foi alterado.");
  };
}
