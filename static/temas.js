/* =========================================================
   TEMAS DA TV
   O admin escolhe o tema em Configurações > "Tema (layout) da TV".
   A TV lê a escolha junto com os outros dados (/api/painel) e
   troca sozinha. "atual" = layout original, sem nenhuma mudança.
   Escrito em ES5 para funcionar nos navegadores das Smart TVs.
========================================================= */
(function () {
    var TEMAS = ["atual", "pulso", "cinema", "mosaico", "linha"];
    var temaAtual = "";
    var cfg = {};
    var listaSalas = [];
    var criado = false;
    var contador = 0;
    var cenaFim = 0;
    var proximaCena = 0;

    function $(id) { return document.getElementById(id); }
    function dd(n) { n = String(n); return n.length < 2 ? "0" + n : n; }
    function txt(v) { return v === null || v === undefined ? "" : String(v).trim(); }
    function esc(v) {
        return String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    }
    function novo(tag, id, classe, html) {
        var e = document.createElement(tag);
        if (id) e.id = id;
        if (classe) e.className = classe;
        if (html) e.innerHTML = html;
        return e;
    }

    /* ---------- elementos extras (escondidos no tema "atual") ---------- */
    function criarExtras() {
        if (criado) return;
        criado = true;

        var hora = $("clockTime");
        if (hora && hora.parentNode) hora.parentNode.insertBefore(novo("span", "temaSeg", "tema-seg"), hora.nextSibling);

        var carrossel = document.querySelector(".carousel-panel");
        if (carrossel) {
            carrossel.appendChild(novo("div", "", "tema-progresso", '<div id="temaBarra"></div>'));
            carrossel.appendChild(novo("div", "temaMiniaturas", "tema-miniaturas"));
        }

        var lado = $("sideCol");
        var salasPainel = document.querySelector(".rooms-panel");
        if (lado) {
            lado.insertBefore(novo("div", "temaRelogio", "tema-relogio",
                '<div class="tema-relogio-saudacao" id="temaSaudacao"></div>' +
                '<div class="tema-relogio-hora" id="temaHora"></div>' +
                '<div class="tema-relogio-data" id="temaData"></div>'), lado.firstChild);
            lado.insertBefore(novo("div", "temaProx", "tema-prox tema-vazio"), salasPainel);
            lado.appendChild(novo("div", "temaRecado", "tema-recado"));
        }
        if (salasPainel) salasPainel.appendChild(novo("div", "temaTimeline", "tema-timeline"));

        var app = document.querySelector(".app");
        if (app) app.appendChild(novo("div", "temaTicker", "tema-ticker",
            '<div class="tema-ticker-rotulo">RECADOS</div><div class="tema-ticker-janela"><div class="tema-ticker-trilho" id="temaTrilho"></div></div>'));
    }

    /* ---------- datas e horas das reuniões ---------- */
    function dataSala(s) {
        var v = txt(s.data_formatada) || txt(s.data);
        var m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(v);
        if (m) { var a = Number(m[3]); if (a < 100) a += 2000; return new Date(a, Number(m[2]) - 1, Number(m[1])); }
        m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
        if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        return null;
    }
    function minutos(h) {
        var m = /(\d{1,2}):(\d{2})/.exec(txt(h));
        return m ? Number(m[1]) * 60 + Number(m[2]) : null;
    }
    function hojeZero() { var h = new Date(); return new Date(h.getFullYear(), h.getMonth(), h.getDate()).getTime(); }
    function nomeSala(s, i) { return txt(s.nome) || txt(s.sala) || ("Sala " + (i + 1)); }
    function statusSala(s) {
        var st = txt(s.status).toUpperCase();
        return st === "OCUPADA" ? "ocupada" : st === "RESERVADA" ? "reservada" : "disponivel";
    }
    function infoSalas() {
        var hoje = hojeZero(), lista = [];
        for (var i = 0; i < listaSalas.length; i++) {
            var s = listaSalas[i], d = dataSala(s);
            lista.push({
                nome: nomeSala(s, i), resp: txt(s.responsavel), status: statusSala(s),
                ini: minutos(s.hora_inicial_fmt || s.horainicial || s.hora_inicial),
                fim: minutos(s.hora_final_fmt || s.horafinal || s.hora_final),
                hoje: !!(d && d.getTime() === hoje), futuro: !!(d && d.getTime() > hoje),
                data: d
            });
        }
        return lista;
    }
    function fmtMin(m) { return dd(Math.floor(m / 60)) + ":" + dd(m % 60); }

    /* ---------- próxima reunião (Pulso / Mosaico) ---------- */
    function atualizarProx(agora) {
        var box = $("temaProx");
        if (!box) return;
        var nowMin = agora.getHours() * 60 + agora.getMinutes() + agora.getSeconds() / 60;
        var lista = infoSalas(), alvo = null;
        for (var i = 0; i < lista.length; i++) {
            var r = lista[i];
            if (r.hoje && r.ini !== null && r.ini > nowMin && (!alvo || r.ini < alvo.ini)) alvo = r;
        }
        if (!alvo) {
            box.className = "tema-prox tema-vazio";
            box.innerHTML = "";
            return;
        }
        var falta = Math.round((alvo.ini - nowMin) * 60);
        var quando;
        if (falta < 600) quando = '<div class="tema-prox-rot">COMEÇA EM</div><div class="tema-prox-tempo">' + dd(Math.floor(falta / 60)) + ":" + dd(falta % 60) + "</div>";
        else if (falta < 3600) quando = '<div class="tema-prox-rot">COMEÇA EM</div><div class="tema-prox-tempo">' + Math.ceil(falta / 60) + " min</div>";
        else quando = '<div class="tema-prox-rot">HOJE ÀS</div><div class="tema-prox-tempo">' + fmtMin(alvo.ini) + "</div>";
        box.className = "tema-prox" + (falta < 600 ? " tema-breve" : "");
        box.innerHTML =
            '<div class="tema-prox-info"><div class="tema-prox-rot">PRÓXIMA REUNIÃO</div>' +
            '<div class="tema-prox-nome">' + esc(alvo.nome) + (alvo.resp ? " · " + esc(alvo.resp) : "") + "</div></div>" +
            '<div class="tema-prox-quando">' + quando + "</div>";
    }

    /* ---------- linha do tempo (tema Linha do dia) ---------- */
    function renderTimeline() {
        var box = $("temaTimeline");
        if (!box) return;
        var lista = infoSalas(), hoje = [], depois = [], i;
        for (i = 0; i < lista.length; i++) {
            if (lista[i].hoje && lista[i].ini !== null) hoje.push(lista[i]);
            else if (lista[i].futuro) depois.push(lista[i]);
        }
        var ini = 8 * 60, fim = 18 * 60;
        for (i = 0; i < hoje.length; i++) {
            ini = Math.min(ini, Math.floor(hoje[i].ini / 60) * 60);
            fim = Math.max(fim, Math.ceil((hoje[i].fim || hoje[i].ini + 60) / 60) * 60);
        }
        box.setAttribute("data-ini", ini);
        box.setAttribute("data-fim", fim);
        var total = fim - ini, passo = total > 600 ? 120 : 60, html = '<div class="tema-tl-area">';
        for (var h = ini; h <= fim; h += passo) {
            html += '<div class="tema-tl-hora" style="top:' + ((h - ini) / total * 100) + '%"><span>' + dd(h / 60) + 'h</span></div>';
        }
        for (i = 0; i < hoje.length; i++) {
            var r = hoje[i], f = r.fim || r.ini + 60;
            html += '<div class="tema-tl-bloco ' + r.status + '" style="top:' + ((r.ini - ini) / total * 100) + '%;height:' +
                (Math.max(f - r.ini, 30) / total * 100) + '%"><b>' + esc(r.nome) + (r.resp ? " · " + esc(r.resp) : "") +
                '</b><span>' + fmtMin(r.ini) + (r.fim ? " – " + fmtMin(r.fim) : "") + "</span></div>";
        }
        if (!hoje.length) html += '<div class="tema-tl-vazio">Nenhuma reunião hoje</div>';
        html += '<div class="tema-tl-agora" id="temaAgora"><i></i><span id="temaAgoraTxt"></span></div></div>';
        if (depois.length) {
            html += '<div class="tema-tl-depois">';
            for (i = 0; i < depois.length && i < 2; i++) {
                var dpo = depois[i];
                html += "<div><b>" + dd(dpo.data.getDate()) + "/" + dd(dpo.data.getMonth() + 1) + "</b> " + esc(dpo.nome) +
                    (dpo.resp ? " · " + esc(dpo.resp) : "") + (dpo.ini !== null ? " · " + fmtMin(dpo.ini) : "") + "</div>";
            }
            html += "</div>";
        }
        box.innerHTML = html;
        moverAgora(new Date());
    }
    function moverAgora(agora) {
        var box = $("temaTimeline"), linha = $("temaAgora");
        if (!box || !linha) return;
        var ini = Number(box.getAttribute("data-ini")), fim = Number(box.getAttribute("data-fim"));
        var m = agora.getHours() * 60 + agora.getMinutes();
        if (m < ini || m > fim) { linha.style.display = "none"; return; }
        linha.style.display = "";
        linha.style.top = ((m - ini) / (fim - ini) * 100) + "%";
        var t = $("temaAgoraTxt");
        if (t) t.textContent = "AGORA " + fmtMin(m);
    }

    /* ---------- faixa de recados (Pulso) e bloco de recado (Mosaico) ---------- */
    function recados() {
        var linhas = txt(cfg.recados_tv).split(/\r?\n/), r = [];
        for (var i = 0; i < linhas.length; i++) if (txt(linhas[i])) r.push(txt(linhas[i]));
        if (!r.length && txt(cfg.rodape)) r.push(txt(cfg.rodape));
        return r;
    }
    function atualizarTextos() {
        var r = recados();
        var trilho = $("temaTrilho");
        if (trilho) {
            var uma = "";
            for (var i = 0; i < r.length; i++) uma += "<span>" + esc(r[i]) + '</span><span class="tema-sep">◆</span>';
            trilho.innerHTML = uma + uma;
            var dur = Math.max(20, Math.round(r.join(" ").length * 0.28));
            trilho.style.animationDuration = dur + "s";
            trilho.style.webkitAnimationDuration = dur + "s";
        }
        var rec = $("temaRecado");
        if (rec) rec.innerHTML = '<div class="tema-recado-rot">RECADO DO DIA</div><div class="tema-recado-txt">' +
            esc(r[0] || "") + '</div><div class="tema-recado-pe">' + esc(txt(cfg.empresa_titulo)) + "</div>";
    }

    /* ---------- miniaturas dos próximos avisos (Linha do dia) ---------- */
    function renderMiniaturas(indice) {
        var box = $("temaMiniaturas");
        var lista = window.avisosCarrossel || [];
        if (!box) return;
        if (!lista.length) { box.innerHTML = ""; return; }
        var html = "";
        for (var k = 0; k < 3 && k < lista.length; k++) {
            var a = lista[(indice + k) % lista.length];
            var url = typeof window.obterUrlMidia === "function" ? window.obterUrlMidia(a) : "";
            var video = typeof window.avisoEhVideo === "function" && window.avisoEhVideo(a);
            html += '<div class="tema-mini' + (k === 0 ? " no-ar" : "") + '">' +
                (video ? '<div class="tema-mini-video"><i class="fa-solid fa-film"></i>' + esc(txt(a.titulo) || "Vídeo") + "</div>"
                       : '<img src="' + esc(url) + '" alt="">') +
                "<span>" + (k === 0 ? "NO AR" : k === 1 ? "PRÓXIMO" : "DEPOIS") + "</span></div>";
        }
        box.innerHTML = html;
    }

    /* ---------- relógio por segundo ---------- */
    var DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
    var MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

    function tique() {
        if (temaAtual === "atual" || !temaAtual) return;
        var agora = new Date();
        contador++;
        var seg = $("temaSeg");
        if (seg) seg.textContent = ":" + dd(agora.getSeconds());
        var h = agora.getHours();
        var e = $("temaHora"); if (e) e.textContent = dd(h) + ":" + dd(agora.getMinutes());
        e = $("temaSaudacao"); if (e) e.textContent = h < 12 ? "Bom dia!" : h < 18 ? "Boa tarde!" : "Boa noite!";
        e = $("temaData"); if (e) e.textContent = DIAS[agora.getDay()] + ", " + agora.getDate() + " " + MESES[agora.getMonth()];
        atualizarProx(agora);
        if (agora.getSeconds() === 0) moverAgora(agora);

        // Mosaico: mostra uma reunião por vez
        if (temaAtual === "mosaico" && contador % 5 === 0) girarSalas();

        // Linha do dia: bolha do atendimento abre e fecha
        var at = $("attendPanel");
        if (at) {
            if (temaAtual === "linha" && at.className.indexOf("alerta") >= 0) {
                // 8 s aberta mostrando os nomes, 4 s fechada
                if (contador % 12 < 8) adicionar(at, "tema-aberta"); else remover(at, "tema-aberta");
            } else {
                remover(at, "tema-aberta");
            }
        }

        // Cinema: a cada 60 s, mostra a agenda em tela cheia por 12 s
        if (temaAtual === "cinema") {
            var corpo = document.body, t = Date.now();
            if (cenaFim && t > cenaFim) { remover(corpo, "cena-agenda"); cenaFim = 0; proximaCena = t + 60000; }
            if (!cenaFim && t > proximaCena && listaSalas.length && !slideEhVideo()) {
                adicionar(corpo, "cena-agenda"); cenaFim = t + 12000;
            }
        }
    }

    function slideEhVideo() {
        var lista = window.avisosCarrossel || [];
        var a = lista[window.currentSlide || 0];
        return !!(a && typeof window.avisoEhVideo === "function" && window.avisoEhVideo(a));
    }

    var salaVez = 0;
    function girarSalas() {
        var itens = document.querySelectorAll("#roomsBody .room-item");
        if (!itens.length) return;
        salaVez = (salaVez + 1) % itens.length;
        for (var i = 0; i < itens.length; i++) {
            if (i === salaVez) adicionar(itens[i], "tema-mostrar"); else remover(itens[i], "tema-mostrar");
        }
    }

    function tem(el, c) { return (" " + el.className + " ").indexOf(" " + c + " ") >= 0; }
    function adicionar(el, c) { if (!tem(el, c)) el.className = (el.className + " " + c).replace(/^\s+/, ""); }
    function remover(el, c) { el.className = (" " + el.className + " ").replace(" " + c + " ", " ").replace(/^\s+|\s+$/g, ""); }

    /* ---------- API usada pelo tv.html ---------- */
    window.Temas = {
        aplicar: function (c) {
            cfg = c || {};
            criarExtras();
            var tema = TEMAS.indexOf(txt(cfg.tema_tv)) >= 0 ? txt(cfg.tema_tv) : "atual";
            atualizarTextos();
            if (tema === temaAtual) return;
            var corpo = document.body;
            for (var i = 0; i < TEMAS.length; i++) remover(corpo, "tema-" + TEMAS[i]);
            remover(corpo, "cena-agenda");
            adicionar(corpo, "tema-" + tema);
            temaAtual = tema;
            cenaFim = 0;
            proximaCena = Date.now() + 30000;
            renderTimeline();
            renderMiniaturas(window.currentSlide || 0);
            // a agenda recalcula a rolagem automática com o novo tamanho
            setTimeout(function () {
                try { window.dispatchEvent(new Event("resize")); } catch (e) {
                    var ev = document.createEvent("UIEvents"); ev.initUIEvent("resize", true, false, window, 0); window.dispatchEvent(ev);
                }
            }, 300);
        },
        slide: function (indice, segundos, video) {
            var barra = $("temaBarra");
            if (barra) {
                barra.style.transition = "none";
                barra.style.width = "0";
                void barra.offsetWidth;
                if (!video) {
                    barra.style.transition = "width " + segundos + "s linear";
                    barra.style.width = "100%";
                }
                barra.parentNode.style.visibility = video ? "hidden" : "";
            }
            renderMiniaturas(indice);
        },
        salas: function (lista) {
            listaSalas = lista || [];
            salaVez = -1;
            renderTimeline();
            if (temaAtual === "mosaico") girarSalas();
        }
    };

    setInterval(tique, 1000);
})();
