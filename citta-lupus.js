/* Percorso: G:\MieiGiochi\lupus\citta-lupus.js */
const CittaLupus = {
  canvas: null,
  ctx: null,
  giocatori: [],
  attori: new Map(),
  fase: "Attesa",
  mioRuolo: "",
  ultimoBruciatoOra: 0,
  ultimoColpoOra: 0,

  avvia() {
    this.canvas = document.getElementById("canvas-citta-lupus");
    if (!this.canvas) return;
    this.canvas.width = 900;
    this.canvas.height = 380;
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
      CittaMappa.accendiFalo(stato.bruciatoUltimo.nome, stato.bruciatoUltimo.ruolo);
    }

    if (stato.colpitoCacciatore && stato.colpitoCacciatore.ora !== this.ultimoColpoOra) {
      this.ultimoColpoOra = stato.colpitoCacciatore.ora;
      const attoreColpito = this.attori.get(stato.colpitoCacciatore.id);
      const px = attoreColpito ? attoreColpito.x : 540;
      const py = attoreColpito ? attoreColpito.y : 210;
      CittaMappa.attivaColpoCacciatore(px, py, stato.colpitoCacciatore.nome);
    }

    const numCase = CittaMappa.caseCoords.length;
    const paletteTunica = ["#e11d48", "#2563eb", "#16a34a", "#9333ea", "#ea580c", "#0891b2", "#db2777", "#ca8a04"];
    const paletteMantello = ["#fde047", "#38bdf8", "#f472b6", "#a3e635", "#c084fc", "#fb923c"];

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
          coloreTunica: paletteTunica.at(idx % paletteTunica.length),
          coloreCappello: paletteMantello.at((idx * 3) % paletteMantello.length),
          stileCappello: idx % 4,
          passo: Math.random() * 10
        });
      }
    });
  },

  scegliDestinazione(attore, g, idx, totaleVivi) {
    const isNotte = this.fase === "Notte";
    const faloInCorso = Date.now() < CittaMappa.faloAttivoFino || this.fase === "Rogo" || this.fase === "Cacciatore_Rogo";

    if (faloInCorso && g.vivo) {
      const ang = (idx / Math.max(1, totaleVivi)) * Math.PI * 2;
      const raggio = 112 + (idx % 3) * 16;
      attore.tx = 450 + Math.cos(ang) * raggio;
      attore.ty = 195 + Math.sin(ang) * (raggio * 0.72);
      return;
    }

    if (isNotte && !g.isLupoVisibile) {
      attore.tx = attore.casaX;
      attore.ty = attore.casaY;
      return;
    }

    attore.tx = 125 + Math.random() * 650;
    attore.ty = 85 + Math.random() * 210;
  },

  ciclo() {
    if (!this.ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const isNotte = this.fase === "Notte";

    CittaMappa.disegnaSfondo(this.ctx, w, h, this.giocatori);

    const vivi = this.giocatori.filter((g) => g.vivo);
    if (!isNotte) {
      vivi.forEach((g, idx) => {
        const a = this.attori.get(g.id);
        if (a) this.muoviEDisegnaAttore(a, g, false, idx, vivi.length);
      });
    }

    CittaMappa.disegnaFalo(this.ctx, w, h);
    CittaMappa.disegnaOscurita(this.ctx, w, h, isNotte);

    if (isNotte) {
      vivi.forEach((g, idx) => {
        const a = this.attori.get(g.id);
        if (!a) return;
        if (g.isLupoVisibile) {
          this.muoviEDisegnaAttore(a, g, true, idx, vivi.length);
        } else {
          a.x += (a.casaX - a.x) * 0.04;
          a.y += (a.casaY - a.y) * 0.04;
        }
      });
    }

    requestAnimationFrame(() => this.ciclo());
  },

  muoviEDisegnaAttore(a, g, modoLupoNotturno, idx, totaleVivi) {
    const faloInCorso = Date.now() < CittaMappa.faloAttivoFino || this.fase === "Rogo";
    if (faloInCorso) this.scegliDestinazione(a, g, idx, totaleVivi);

    const dx = a.tx - a.x;
    const dy = a.ty - a.y;
    const dist = Math.hypot(dx, dy);
    let inMovimento = false;

    if (dist < 4 || (!faloInCorso && Math.random() < 0.01)) {
      if (!faloInCorso) this.scegliDestinazione(a, g, idx, totaleVivi);
    } else {
      const vel = faloInCorso ? 2.2 : (modoLupoNotturno ? 1.4 : 0.95);
      a.x += (dx / dist) * vel;
      a.y += (dy / dist) * vel;
      a.passo += 0.22;
      inMovimento = true;
    }

    this.disegnaUmanoFiabesco(a, g, modoLupoNotturno, inMovimento);
  },

  disegnaUmanoFiabesco(a, g, modoLupoNotturno, inMovimento) {
    const ctx = this.ctx;
    const x = a.x, y = a.y;
    const oscillaGambe = inMovimento ? Math.sin(a.passo) * 3.5 : 0;

    // Gambe e stivaletti
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - 2.5, y + 3);
    ctx.lineTo(x - 3 - oscillaGambe, y + 11);
    ctx.moveTo(x + 2.5, y + 3);
    ctx.lineTo(x + 3 + oscillaGambe, y + 11);
    ctx.stroke();

    // Tunica fiabesca svasata
    ctx.fillStyle = modoLupoNotturno ? "#dc2626" : a.coloreTunica;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 7);
    ctx.lineTo(x + 4, y - 7);
    ctx.lineTo(x + 7, y + 4);
    ctx.lineTo(x - 7, y + 4);
    ctx.closePath();
    ctx.fill();

    // Cintura dorata
    ctx.fillStyle = "#facc15";
    ctx.fillRect(x - 5, y - 2, 10, 2);

    // Braccia multicolorate
    ctx.strokeStyle = modoLupoNotturno ? "#fca5a5" : a.coloreCappello;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 6);
    ctx.lineTo(x - 7, y + 1 + oscillaGambe * 0.5);
    ctx.moveTo(x + 4, y - 6);
    ctx.lineTo(x + 7, y + 1 - oscillaGambe * 0.5);
    ctx.stroke();

    // Testa
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(x, y - 11, 4.3, 0, Math.PI * 2);
    ctx.fill();

    // Cappello di foggia fiabesca (4 varianti)
    ctx.fillStyle = modoLupoNotturno ? "#7f1d1d" : a.coloreCappello;
    if (a.stileCappello === 0) {
      // Cappello a punta da mago/fata
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 14);
      ctx.lineTo(x, y - 24);
      ctx.lineTo(x + 6, y - 14);
      ctx.closePath();
      ctx.fill();
    } else if (a.stileCappello === 1) {
      // Cappello da menestrello con piuma
      ctx.fillRect(x - 5, y - 17, 10, 3.5);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 3, y - 16);
      ctx.lineTo(x + 7, y - 23);
      ctx.stroke();
    } else if (a.stileCappello === 2) {
      // Cappuccio da folletto ricurvo
      ctx.beginPath();
      ctx.moveTo(x - 4.5, y - 14);
      ctx.quadraticCurveTo(x - 2, y - 23, x + 6, y - 20);
      ctx.lineTo(x + 4.5, y - 14);
      ctx.closePath();
      ctx.fill();
    } else {
      // Coroncina dorata
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.moveTo(x - 4, y - 14);
      ctx.lineTo(x - 4, y - 18);
      ctx.lineTo(x - 2, y - 16);
      ctx.lineTo(x, y - 19);
      ctx.lineTo(x + 2, y - 16);
      ctx.lineTo(x + 4, y - 18);
      ctx.lineTo(x + 4, y - 14);
      ctx.closePath();
      ctx.fill();
    }

    // Nome corto sopra il cappello
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(g.nome.slice(0, 10), x, y - 25);
  }
};

window.addEventListener("DOMContentLoaded", () => CittaLupus.avvia());
