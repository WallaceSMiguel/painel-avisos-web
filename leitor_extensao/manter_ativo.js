// Roda DENTRO da página do Messenger (mundo da página), antes do site carregar.
// O Messenger se desconecta quando percebe que a aba foi para segundo plano
// (o atendente abriu outra aba). Aqui a página passa a "achar" que está
// sempre visível e com foco, então continua conectada e recebendo os clientes.
// Não muda nada do que o atendente vê ou faz.
(() => {
  "use strict";
  const definir = (alvo, prop, valor) => {
    try { Object.defineProperty(alvo, prop, { configurable: true, get: () => valor }); } catch (e) { /* ignora */ }
  };
  definir(Document.prototype, "hidden", false);
  definir(Document.prototype, "webkitHidden", false);
  definir(Document.prototype, "visibilityState", "visible");
  definir(Document.prototype, "webkitVisibilityState", "visible");
  try { Document.prototype.hasFocus = function () { return true; }; } catch (e) { /* ignora */ }

  // segura os avisos de "aba escondida" e "janela sem foco" antes que o site os veja
  const bloquear = (evento) => { evento.stopImmediatePropagation(); };
  for (const nome of ["visibilitychange", "webkitvisibilitychange", "freeze", "pagehide"]) {
    document.addEventListener(nome, bloquear, true);
    window.addEventListener(nome, bloquear, true);
  }
  window.addEventListener("blur", (e) => { if (e.target === window) e.stopImmediatePropagation(); }, true);
})();
