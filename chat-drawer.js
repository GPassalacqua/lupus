/* chat-drawer.js - Gestione apertura/chiusura chat e notifica nuovi messaggi */
(function () {
  let messaggiNonLetti = 0;

  function aggiornaBadgeChat() {
    const badge = document.getElementById("badge-nuovi-msg");
    if (!badge) return;
    if (messaggiNonLetti > 0) {
      badge.style.display = "inline-block";
      badge.textContent = messaggiNonLetti > 99 ? "99+" : String(messaggiNonLetti);
    } else {
      badge.style.display = "none";
    }
  }

  function impostaStatoChat(aperta) {
    const pannello = document.getElementById("pannello-chat-flottante");
    if (!pannello) return;
    pannello.classList.toggle("aperta", aperta);
    if (aperta) {
      messaggiNonLetti = 0;
      aggiornaBadgeChat();
      const input = document.getElementById("msgInput");
      if (input) input.focus();
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const btnApri = document.getElementById("btn-apri-chat-gioco");
    const btnChiudi = document.getElementById("btn-chiudi-chat-gioco");
    const pannello = document.getElementById("pannello-chat-flottante");
    const chatBox = document.getElementById("chatBox");

    if (btnApri && pannello) {
      btnApri.addEventListener("click", () => {
        impostaStatoChat(!pannello.classList.contains("aperta"));
      });
    }
    if (btnChiudi) {
      btnChiudi.addEventListener("click", () => impostaStatoChat(false));
    }

    if (chatBox && pannello) {
      const obs = new MutationObserver(() => {
        if (!pannello.classList.contains("aperta")) {
          messaggiNonLetti++;
          aggiornaBadgeChat();
        }
      });
      obs.observe(chatBox, { childList: true });
    }
  });
})();

