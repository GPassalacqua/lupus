/* citta-lupus.js - Movimento abitanti, rientro notturno e visibilita segreta Lupi */
const CittaLupus = {
  canvas: null,
  ctx: null,
  giocatori: [],
  attori: new Map(),
  fase: "Attesa",
  mioRuolo: "",
  ultimoBruciatoOra: 0,

  avvia() {
    this.canvas = document.getElementById("cittaCanvas");
    if (!this.canvas) return;
    this.canvas.width = 900;
    this.canvas.height = 430;
    this.ctx = this.canvas.getContext("2d");
    CittaMappa.inizializzaCase(this.canvas.width, this.canvas.height);
    requestAnimationFrame(() => this.ciclo());
  },


  aggiornaStato(stato) {
    if (!stato) return;
    this.fase = stato.fase || "Attesa";
    this.mioRuolo = stato.mioRuolo || "";
    this.giocatori = stato.giocatori || [];

    if (stato.bruciatoUltimo && stato.bruciatoUltimo.ora !== this.ultimoBruciatoOra) {
      this.ultimoBruciatoOra = stato.bruciatoUltimo.ora;
      CittaMappa.accendiFalo(stato.bruciatoUltimo.nome);
    }

    const numCase = CittaMappa.caseCoords.length;
    this.giocatori.forEach((g, idx) => {
      const cIdx = (g.casaIndex !== undefined ? g.casaIndex : idx) % numCase;
      const casa = CittaMappa.caseCoords.at(cIdx);
      if (!this.attori.has(g.id)) {
        this.attori.set(g.id, {
          x: casa.x,
          y: casa.y,
          tx: casa.x,
          ty: casa.y,
          casaX: casa.x,
          casaY: casa.y,
          colore: "hsl(" + ((idx * 47) % 360) + ", 75%, 55%)"
        });
      }
    });
  },

  scegliDestinazione(attore, g) {
    const isNotte = this.fase === "Notte";
    const faloInCorso = Date.now() < CittaMappa.faloAttivoFino;

    if (faloInCorso && g.vivo) {
      const ang = Math.random() * Math.PI * 2;
      attore.tx = 450 + Math.cos(ang) * 105;
      attore.ty = 215 + Math.sin(ang) * 105;
      return;
    }

    if (isNotte && !g.isLupoVisibile) {
      attore.tx = attore.casaX;
      attore.ty = attore.casaY;
      return;
    }

    attore.tx = 120 + Math.random() * 660;
    attore.ty = 90 + Math.random() * 250;
  },

  ciclo() {
    if (!this.ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const isNotte = this.fase === "Notte";

    CittaMappa.disegnaSfondo(this.ctx, w, h, this.giocatori);

    // 1. Disegna i cittadini di giorno (prima del buio)
    if (!isNotte) {
      this.giocatori.forEach((g) => {
        if (!g.vivo) return;
        const a = this.attori.get(g.id);
        if (!a) return;
        this.muoviEDisegnaAttore(a, g, false);
      });
    }

    CittaMappa.disegnaFalo(this.ctx, w, h);
    CittaMappa.disegnaOscurita(this.ctx, w, h, isNotte);

    // 2. Di notte: rientro verso casa e movimento segreto dei soli Lupi sopra il buio
    if (isNotte) {
      this.giocatori.forEach((g) => {
        if (!g.vivo) return;
        const a = this.attori.get(g.id);
        if (!a) return;
        if (g.isLupoVisibile) {
          this.muoviEDisegnaAttore(a, g, true);
        } else {
          a.x += (a.casaX - a.x) * 0.04;
          a.y += (a.casaY - a.y) * 0.04;
        }
      });
    }

    requestAnimationFrame(() => this.ciclo());
  },

  muoviEDisegnaAttore(a, g, modoLupoNotturno) {
    const dx = a.tx - a.x;
    const dy = a.ty - a.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 4 || Math.random() < 0.01) {
      this.scegliDestinazione(a, g);
    } else {
      const vel = modoLupoNotturno ? 1.4 : 0.9;
      a.x += (dx / dist) * vel;
      a.y += (dy / dist) * vel;
    }

    this.ctx.fillStyle = modoLupoNotturno ? "#ef4444" : a.colore;
    this.ctx.beginPath();
    this.ctx.arc(a.x, a.y, modoLupoNotturno ? 8 : 6, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.strokeStyle = "#ffffff";
    this.ctx.lineWidth = 1.5;
    this.ctx.stroke();

    this.ctx.fillStyle = "#ffffff";
    this.ctx.font = "10px sans-serif";
    this.ctx.textAlign = "center";
    this.ctx.fillText(g.nome.slice(0, 10), a.x, a.y - 10);
  }
};

window.addEventListener("DOMContentLoaded", () => CittaLupus.avvia());
