/* Percorso: G:\MieiGiochi\lupus\citta-mappa.js */
const CittaMappa = {
  buioAttuale: 0,
  faloAttivoFino: 0,
  nomeBruciato: "",
  ruoloBruciato: "",
  colpoSparo: null,
  caseCoords: [],
  scintille: [],

  inizializzaCase(larghezza, altezza) {
    this.caseCoords = [];
    for (let i = 0; i < 10; i++) this.caseCoords.push({ x: 55 + i * 82, y: 38 });
    for (let i = 0; i < 10; i++) this.caseCoords.push({ x: 55 + i * 82, y: altezza - 45 });
    for (let i = 0; i < 6; i++) {
      this.caseCoords.push({ x: 45, y: 95 + i * 48 });
      this.caseCoords.push({ x: larghezza - 45, y: 95 + i * 48 });
    }
  },

  accendiFalo(nomeCondannato, ruoloCondannato) {
    this.nomeBruciato = nomeCondannato || "Condannato";
    this.ruoloBruciato = ruoloCondannato || "";
    this.faloAttivoFino = Date.now() + 15000;
    this.scintille = [];
    for (let i = 0; i < 60; i++) {
      this.scintille.push({
        dx: (Math.random() - 0.5) * 90,
        dy: Math.random() * 110,
        vel: 1.0 + Math.random() * 1.8
      });
    }
    if (typeof LupusAudio !== "undefined") LupusAudio.suonaRogoConGemiti();
  },

  attivaColpoCacciatore(xBersaglio, yBersaglio, nomeBersaglio) {
    this.colpoSparo = {
      x: xBersaglio,
      y: yBersaglio,
      nome: nomeBersaglio,
      finoA: Date.now() + 12000,
      inizio: Date.now()
    };
    if (typeof LupusAudio !== "undefined") LupusAudio.suonaSparoCacciatore();
  },

  disegnaSfondo(ctx, w, h, giocatori) {
    ctx.fillStyle = "#4d7c0f";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#a8a29e";
    ctx.fillRect(95, 72, w - 190, h - 144);
    ctx.fillStyle = "#65a30d";
    ctx.fillRect(130, 105, w - 260, h - 210);

    const cx = w / 2, cy = h / 2;
    ctx.fillStyle = "#d6d3d1";
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#78716c";
    ctx.lineWidth = 3;
    ctx.stroke();

    for (let i = 0; i < this.caseCoords.length; i++) {
      const c = this.caseCoords.at(i);
      const ab = giocatori.at(i);
      ctx.fillStyle = "#fef3c7";
      ctx.fillRect(c.x - 16, c.y - 10, 32, 22);
      ctx.fillStyle = ab && !ab.vivo ? "#475569" : "#b91c1c";
      ctx.beginPath();
      ctx.moveTo(c.x - 20, c.y - 10);
      ctx.lineTo(c.x, c.y - 24);
      ctx.lineTo(c.x + 20, c.y - 10);
      ctx.closePath();
      ctx.fill();

      if (ab) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "9px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(ab.nome.slice(0, 15), c.x, c.y + 21);
      }
    }
  },

  disegnaFalo(ctx, w, h) {
    const cx = w / 2, cy = h / 2 + 16;
    const t = Date.now() / 85;

    if (Date.now() <= this.faloAttivoFino) {
      const grad = ctx.createRadialGradient(cx, cy - 30, 12, cx, cy - 30, 135);
      grad.addColorStop(0, "rgba(251, 146, 60, 0.72)");
      grad.addColorStop(1, "rgba(251, 146, 60, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy - 30, 135, 0, Math.PI * 2);
      ctx.fill();

      // Palo e sagoma del condannato che si agita tra le fiamme
      ctx.fillStyle = "#291509";
      ctx.fillRect(cx - 4, cy - 85, 8, 85);
      const oscilla = Math.sin(t * 2.2) * 3;
      ctx.fillStyle = "#1c1917";
      ctx.beginPath();
      ctx.arc(cx + oscilla, cy - 64, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 6 + oscilla, cy - 57, 12, 24);

      // Catasta di legna
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 7;
      for (let liv = 0; liv < 4; liv++) {
        const larg = 52 - liv * 9;
        const yLiv = cy - liv * 10;
        ctx.beginPath();
        ctx.moveTo(cx - larg, yLiv);
        ctx.lineTo(cx + larg, yLiv - 6);
        ctx.moveTo(cx + larg, yLiv);
        ctx.lineTo(cx - larg, yLiv - 6);
        ctx.stroke();
      }

      // Tre strati di fiamme alte e spettacolari
      const altFiamma = 88 + Math.sin(t) * 16;
      const strati = [
        { larg: 54, scala: 1.0, col: "rgba(220, 38, 38, 0.9)" },
        { larg: 38, scala: 0.82, col: "rgba(249, 115, 22, 0.94)" },
        { larg: 22, scala: 0.62, col: "rgba(253, 224, 71, 0.98)" }
      ];
      strati.forEach((s, idx) => {
        ctx.fillStyle = s.col;
        ctx.beginPath();
        ctx.moveTo(cx - s.larg, cy);
        ctx.quadraticCurveTo(cx - s.larg * 0.65, cy - altFiamma * 0.72 * s.scala, cx + Math.sin(t * (1.2 + idx * 0.3)) * 12, cy - altFiamma * s.scala);
        ctx.quadraticCurveTo(cx + s.larg * 0.65, cy - altFiamma * 0.72 * s.scala, cx + s.larg, cy);
        ctx.fill();
      });

      // Scintille verso l'alto
      ctx.fillStyle = "#fef08a";
      this.scintille.forEach((s) => {
        s.dy += s.vel;
        if (s.dy > 115) s.dy = 0;
        ctx.fillRect(cx + s.dx + Math.sin(t + s.dy * 0.1) * 8, cy - 18 - s.dy, 3, 3);
      });

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      const tagRuolo = this.ruoloBruciato ? " (" + this.ruoloBruciato + ")" : "";
      ctx.fillText("ROGO IN PIAZZA: " + this.nomeBruciato.toUpperCase() + tagRuolo, cx, cy - 98);
    }

    // Sceneggiata sparo e morte spettatore colpito dal Cacciatore
    if (this.colpoSparo && Date.now() <= this.colpoSparo.finoA) {
      const sp = this.colpoSparo;
      const trascorso = Date.now() - sp.inizio;
      if (trascorso < 600) {
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 45);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();
      }
      // Spettatore disteso a terra
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(-10, -5, 18, 10);
      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.arc(-14, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "#ef4444";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("COLPITO! " + sp.nome, sp.x, sp.y - 14);
    }
  },

  disegnaOscurita(ctx, w, h, isNotte) {
    const target = isNotte ? 0.78 : 0;
    this.buioAttuale += (target - this.buioAttuale) * 0.02;
    if (this.buioAttuale > 0.01) {
      ctx.fillStyle = "rgba(10, 15, 35, " + this.buioAttuale.toFixed(3) + ")";
      ctx.fillRect(0, 0, w, h);
    }
  }
};
