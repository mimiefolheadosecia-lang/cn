/* CN · mensageiro — interface */
import * as nuvem from './nuvem.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const ICONE_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>';
const ICONE_TIQUE = '<svg class="tique" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 13l4 4L14 9"/><path d="M9 15l3 3L22 7"/></svg>';

let eu = null;
let conversas = [];
let aberta = null;
let msgs = [];
let pessoas = {};
let midias = {};
let vistos = {};
let pararConversas = null;
let pararMsgs = null;
let modoCriar = false;
let audioAtual = null;
let gravador = null;
let pedacos = [];
let segundos = 0;
let timerGrav = null;
let assinatura = '';

/* ---------- utilidades ---------- */

function iniciais(nome) {
  const p = String(nome || '?').trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '?';
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return (p[0][0] + p[p.length - 1][0]).toUpperCase();
}

function corDe(uid) {
  let h = 0;
  const s = String(uid || 'x');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return 'hsl(' + h + ' 58% 44%)';
}

function avatarHtml(uid, nome, tam) {
  const t = tam || 50;
  return '<div class="avatar" style="width:' + t + 'px;height:' + t + 'px;font-size:' +
    Math.round(t * 0.36) + 'px;background:' + corDe(uid) + '">' + esc(iniciais(nome)) + '</div>';
}

function hora(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function diaDe(ts) {
  const d = new Date(ts);
  const hoje = new Date();
  const ontem = new Date();
  ontem.setDate(hoje.getDate() - 1);
  const igual = (a, b) => a.toDateString() === b.toDateString();
  if (igual(d, hoje)) return 'Hoje';
  if (igual(d, ontem)) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function durTxt(seg) {
  const s = Math.max(0, Math.round(seg || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

let brindeTimer = null;
function brinde(msg) {
  const el = $('brinde');
  el.textContent = msg;
  el.classList.add('brinde--visivel');
  clearTimeout(brindeTimer);
  brindeTimer = setTimeout(() => el.classList.remove('brinde--visivel'), 3200);
}

function mostrarTela(id) {
  ['tela-login', 'tela-lista', 'tela-conversa'].forEach((t) => {
    const el = $(t);
    if (!el) return;
    el.classList.toggle('tela--ativa', t === id);
    el.classList.toggle('tela--sai', t !== id);
  });
}

function abrirFolha(id) { $(id).classList.add('folha--aberta'); }
function fecharFolha(id) { $(id).classList.remove('folha--aberta'); }

function outroDe(cid) {
  const c = conversas.find((x) => x.id === cid);
  if (c && c.membros) return c.membros.find((u) => u !== eu.uid);
  return String(cid).split('_').find((u) => u !== eu.uid);
}

/* ---------- entrada ---------- */

function erroLogin(msg) {
  const el = $('login-erro');
  if (!msg) { el.textContent = ''; el.classList.add('oculto'); return; }
  el.textContent = msg;
  el.classList.remove('oculto');
}

function traduzErro(e) {
  const c = String((e && e.code) || '');
  if (c.indexOf('email-already-in-use') >= 0) return 'Já existe conta com esse e-mail. Toque em Entrar.';
  if (c.indexOf('invalid-email') >= 0) return 'Esse e-mail não parece válido.';
  if (c.indexOf('weak-password') >= 0) return 'A senha precisa de pelo menos 6 caracteres.';
  if (c.indexOf('wrong-password') >= 0 || c.indexOf('invalid-credential') >= 0) return 'E-mail ou senha não conferem.';
  if (c.indexOf('user-not-found') >= 0) return 'Não achei conta com esse e-mail. Toque em Criar conta.';
  if (c.indexOf('too-many-requests') >= 0) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  if (c.indexOf('network') >= 0) return 'Sem conexão com o servidor.';
  if (c.indexOf('operation-not-allowed') >= 0) return 'O login por e-mail não está ativado no servidor.';
  return 'Não consegui entrar. Tente de novo.';
}

function definirModo(criar) {
  modoCriar = criar;
  $('aba-entrar').classList.toggle('is-ativa', !criar);
  $('aba-criar').classList.toggle('is-ativa', criar);
  $('campo-nome').classList.toggle('oculto', !criar);
  $('btn-login').textContent = criar ? 'Criar conta' : 'Entrar';
  $('login-senha').setAttribute('autocomplete', criar ? 'new-password' : 'current-password');
  erroLogin('');
}

/* ---------- lista ---------- */

async function carregarPessoas() {
  const faltando = [];
  conversas.forEach((c) => {
    const outro = (c.membros || []).find((u) => u !== eu.uid);
    if (outro && !pessoas[outro]) faltando.push(outro);
  });
  if (!faltando.length) return;
  await Promise.all(faltando.map(async (uid) => {
    try { pessoas[uid] = await nuvem.usuarioPorId(uid); }
    catch (e) { pessoas[uid] = { uid: uid, nome: 'Contato' }; }
  }));
  renderLista();
}

function renderLista() {
  if (!eu) return;
  const alvo = $('lista');
  const busca = ($('busca').value || '').trim().toLowerCase();
  const itens = conversas.slice().sort((a, b) => (b.atualizadoEm || 0) - (a.atualizadoEm || 0));
  const visiveis = itens.filter((c) => {
    if (!busca) return true;
    const p = pessoas[outroDe(c.id)] || {};
    return String(p.nome || '').toLowerCase().indexOf(busca) >= 0 ||
      String(p.email || '').toLowerCase().indexOf(busca) >= 0;
  });

  if (!visiveis.length) {
    alvo.innerHTML = '<p class="lista-vazia">' +
      (busca ? 'Nenhuma conversa com esse nome.' : 'Nenhuma conversa ainda. Toque no botão para começar.') +
      '</p>';
    return;
  }

  alvo.innerHTML = visiveis.map((c) => {
    const outro = outroDe(c.id);
    const p = pessoas[outro] || { nome: 'Contato' };
    const naoLidas = (c.naoLidas && c.naoLidas[eu.uid]) || 0;
    const u = c.ultimaMensagem;
    let previa = 'Comece a conversa';
    if (u) {
      const corpo = u.tipo === 'texto' ? u.texto : (u.tipo === 'audio' ? 'Áudio' : 'Foto');
      previa = (u.de === eu.uid ? 'Você: ' : '') + corpo;
    }
    return '<button class="conv" type="button" data-cid="' + esc(c.id) + '">' +
      avatarHtml(outro, p.nome, 50) +
      '<span class="conv-corpo">' +
        '<span class="conv-topo"><span class="conv-nome">' + esc(p.nome) + '</span>' +
        '<span class="conv-hora">' + (u ? hora(u.ts) : '') + '</span></span>' +
        '<span class="conv-ultima"><span>' + esc(previa) + '</span>' +
        (naoLidas ? '<span class="badge">' + naoLidas + '</span>' : '') + '</span>' +
      '</span></button>';
  }).join('');

  Array.prototype.forEach.call(alvo.querySelectorAll('.conv'), (b) => {
    b.addEventListener('click', () => abrirConversa(b.getAttribute('data-cid')));
  });
}

/* ---------- conversa ---------- */

function htmlMensagem(m) {
  const meu = m.de === eu.uid;
  let corpo = '';
  if (m.tipo === 'texto') {
    corpo = '<div>' + esc(m.texto).replace(/\n/g, '<br>') + '</div>';
  } else if (m.tipo === 'foto') {
    const src = midias[m.midiaId];
    corpo = src
      ? '<img class="foto" src="' + src + '" alt="Foto">'
      : '<div class="foto--pendente" data-midia="' + esc(m.midiaId) + '">Carregando foto…</div>';
  } else if (m.tipo === 'audio') {
    corpo = '<div class="audio">' +
      '<button class="audio-play" type="button" data-tocar="' + esc(m.midiaId) + '" aria-label="Tocar áudio">' + ICONE_PLAY + '</button>' +
      '<div class="audio-trilha"><div class="audio-barra"></div></div>' +
      '<span class="audio-dur">' + durTxt(m.dur) + '</span></div>';
  }
  return '<div class="msg ' + (meu ? 'msg--eu' : 'msg--ele') + '">' +
    '<div class="balao">' + corpo +
    '<div class="balao-rodape"><span>' + hora(m.ts) + '</span>' + (meu ? ICONE_TIQUE : '') + '</div>' +
    '</div></div>';
}

function renderConversa() {
  const alvo = $('mensagens');
  const sig = msgs.length + '|' + (msgs.length ? msgs[msgs.length - 1].id : '');
  if (sig === assinatura) return;
  assinatura = sig;

  const perto = alvo.scrollHeight - alvo.scrollTop - alvo.clientHeight < 140;

  if (!msgs.length) {
    alvo.innerHTML = '<p class="lista-vazia">Nenhuma mensagem ainda. Diga oi.</p>';
    return;
  }

  let html = '';
  let diaAtual = '';
  msgs.forEach((m) => {
    const d = diaDe(m.ts);
    if (d !== diaAtual) { diaAtual = d; html += '<div class="separador-dia">' + esc(d) + '</div>'; }
    html += htmlMensagem(m);
  });
  alvo.innerHTML = html;

  if (perto) alvo.scrollTop = alvo.scrollHeight;

  Array.prototype.forEach.call(alvo.querySelectorAll('[data-tocar]'), (b) => {
    b.addEventListener('click', () => tocarAudio(b.getAttribute('data-tocar'), b));
  });

  carregarMidias();
}

async function carregarMidias() {
  const faltam = msgs.filter((m) => m.midiaId && !midias[m.midiaId]);
  for (let i = 0; i < faltam.length; i++) {
    const m = faltam[i];
    try {
      const d = await nuvem.carregarMidia(aberta, m.midiaId);
      if (d && d.dados) {
        midias[m.midiaId] = d.dados;
        if (m.tipo === 'foto') {
          const el = document.querySelector('[data-midia="' + m.midiaId + '"]');
          if (el) {
            const img = document.createElement('img');
            img.className = 'foto';
            img.src = d.dados;
            img.alt = 'Foto';
            el.replaceWith(img);
          }
        }
      }
    } catch (e) {}
  }
}

async function tocarAudio(midiaId, botao) {
  let dados = midias[midiaId];
  if (!dados) {
    try {
      const d = await nuvem.carregarMidia(aberta, midiaId);
      if (!d || !d.dados) { brinde('Áudio não disponível.'); return; }
      dados = midias[midiaId] = d.dados;
    } catch (e) { brinde('Não consegui abrir o áudio.'); return; }
  }
  if (audioAtual) { audioAtual.pause(); audioAtual = null; }
  const a = new Audio(dados);
  audioAtual = a;
  const barra = botao.parentElement.querySelector('.audio-barra');
  a.addEventListener('timeupdate', () => {
    if (a.duration) barra.style.width = (a.currentTime / a.duration * 100) + '%';
  });
  a.addEventListener('ended', () => { barra.style.width = '0'; });
  a.play().catch(() => brinde('Toque de novo para ouvir.'));
}

async function abrirConversa(cid) {
  aberta = cid;
  msgs = [];
  assinatura = '';
  $('mensagens').innerHTML = '';

  const outro = outroDe(cid);
  const p = pessoas[outro] || { nome: 'Contato' };
  $('chat-nome').textContent = p.nome;
  $('chat-sobre').textContent = 'no CN';
  $('chat-avatar').innerHTML = avatarHtml(outro, p.nome, 40);

  mostrarTela('tela-conversa');

  if (pararMsgs) pararMsgs();
  pararMsgs = nuvem.ouvirMensagens(cid, (lista, err) => {
    if (err) { brinde('Sem acesso a esta conversa.'); return; }
    msgs = lista;
    renderConversa();
    nuvem.marcarLida(cid, eu.uid);
  });

  if (!pessoas[outro]) {
    try {
      const q = await nuvem.usuarioPorId(outro);
      pessoas[outro] = q;
      $('chat-nome').textContent = q.nome;
      $('chat-avatar').innerHTML = avatarHtml(outro, q.nome, 40);
    } catch (e) {}
  }
}

function voltarLista() {
  if (pararMsgs) { pararMsgs(); pararMsgs = null; }
  aberta = null;
  msgs = [];
  assinatura = '';
  mostrarTela('tela-lista');
  renderLista();
}

/* ---------- envio ---------- */

function autoAltura() {
  const t = $('campo-texto');
  t.style.height = 'auto';
  t.style.height = Math.min(t.scrollHeight, 120) + 'px';
}

async function enviarTextoAtual() {
  const campo = $('campo-texto');
  const texto = campo.value.trim();
  if (!texto || !aberta) return;
  campo.value = '';
  autoAltura();
  try {
    await nuvem.enviarTexto(aberta, eu.uid, outroDe(aberta), texto);
  } catch (e) {
    campo.value = texto;
    autoAltura();
    brinde('Não consegui enviar. Verifique a internet.');
  }
}

function comprimirImagem(arquivo) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);
    img.onload = () => {
      const max = 900;
      let w = img.width;
      let h = img.height;
      if (w > h && w > max) { h = Math.round(h * max / w); w = max; }
      else if (h >= w && h > max) { w = Math.round(w * max / h); h = max; }
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}

async function enviarFoto(arquivo) {
  if (!arquivo || !aberta) return;
  brinde('Preparando a foto…');
  const dados = await comprimirImagem(arquivo);
  if (!dados) { brinde('Não consegui preparar a foto.'); return; }
  if (dados.length > 900000) { brinde('Foto grande demais. Tente outra.'); return; }
  try {
    await nuvem.enviarMidia(aberta, eu.uid, outroDe(aberta), 'foto', dados, 0);
  } catch (e) {
    brinde('Não consegui enviar a foto.');
  }
}

async function comecarGravacao() {
  if (!navigator.mediaDevices || !window.MediaRecorder) {
    brinde('Este navegador não grava áudio.');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    pedacos = [];
    const tipo = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
    gravador = tipo
      ? new MediaRecorder(stream, { mimeType: tipo, audioBitsPerSecond: 24000 })
      : new MediaRecorder(stream, { audioBitsPerSecond: 24000 });
    gravador.ondataavailable = (e) => { if (e.data && e.data.size) pedacos.push(e.data); };
    gravador.start();
    segundos = 0;
    $('gravando-tempo').textContent = '0:00';
    $('gravando').classList.remove('oculto');
    $('composer').classList.add('oculto');
    clearInterval(timerGrav);
    timerGrav = setInterval(() => {
      segundos++;
      $('gravando-tempo').textContent = durTxt(segundos);
      if (segundos >= 120) pararGravacao(true);
    }, 1000);
  } catch (e) {
    brinde('Preciso da permissão do microfone para gravar.');
  }
}

function pararGravacao(enviar) {
  if (!gravador) return;
  clearInterval(timerGrav);
  const g = gravador;
  const dur = segundos;
  gravador = null;
  $('gravando').classList.add('oculto');
  $('composer').classList.remove('oculto');

  g.onstop = () => {
    try { g.stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
    if (!enviar) return;
    const blob = new Blob(pedacos, { type: g.mimeType || 'audio/webm' });
    if (blob.size < 500) { brinde('Áudio muito curto.'); return; }
    const leitor = new FileReader();
    leitor.onload = async () => {
      const dados = leitor.result;
      if (dados.length > 900000) { brinde('Áudio longo demais. Grave até 1 minuto.'); return; }
      try {
        await nuvem.enviarMidia(aberta, eu.uid, outroDe(aberta), 'audio', dados, dur);
      } catch (e) {
        brinde('Não consegui enviar o áudio.');
      }
    };
    leitor.readAsDataURL(blob);
  };
  g.stop();
}

/* ---------- notificações ---------- */

function atualizarNotificacao() {
  const txt = $('notificacao-txt');
  if (!('Notification' in window)) { txt.textContent = 'Notificações não disponíveis'; return; }
  if (Notification.permission === 'granted') txt.textContent = 'Notificações ativadas';
  else if (Notification.permission === 'denied') txt.textContent = 'Notificações bloqueadas no navegador';
  else txt.textContent = 'Ativar notificações';
}

function notificar(titulo, corpo) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (document.visibilityState === 'visible' && aberta) return;
  try {
    new Notification(titulo, { body: corpo, icon: 'icon-512.png', tag: 'cn' });
  } catch (e) {}
}

/* ---------- sessão ---------- */

async function entrarNoApp() {
  $('marca-sub').textContent = eu.nome;
  $('ajuste-nome').value = eu.nome;
  $('ajuste-conta').innerHTML =
    '<div class="linha-info"><span>Nome</span><b>' + esc(eu.nome) + '</b></div>' +
    '<div class="linha-info"><span>E-mail</span><b>' + esc(eu.email) + '</b></div>';
  atualizarNotificacao();
  mostrarTela('tela-lista');

  if (pararConversas) pararConversas();
  pararConversas = nuvem.ouvirConversas(eu.uid, (lista, err) => {
    if (err) { brinde('Sem permissão para ler as conversas.'); return; }
    lista.forEach((c) => {
      const u = c.ultimaMensagem;
      if (!u || u.de === eu.uid) return;
      const antes = vistos[c.id] || 0;
      if (u.ts > antes) {
        vistos[c.id] = u.ts;
        if (c.id !== aberta) {
          const p = pessoas[outroDe(c.id)] || {};
          notificar(p.nome || 'Nova mensagem', u.tipo === 'texto' ? u.texto : (u.tipo === 'audio' ? 'Áudio' : 'Foto'));
        }
      }
    });
    conversas = lista;
    carregarPessoas();
    renderLista();
  });
}

async function sairDaConta() {
  try { await nuvem.sair(); } catch (e) {}
  fecharFolha('folha-ajustes');
}

/* ---------- eventos ---------- */

function ligarEventos() {
  $('aba-entrar').addEventListener('click', () => definirModo(false));
  $('aba-criar').addEventListener('click', () => definirModo(true));

  async function tentarEntrar() {
    const email = $('login-email').value.trim();
    const senha = $('login-senha').value;
    const nome = $('login-nome').value.trim();
    if (!email || senha.length < 6) {
      erroLogin('Informe o e-mail e uma senha de pelo menos 6 caracteres.');
      return;
    }
    if (modoCriar && !nome) { erroLogin('Diga seu nome para criar a conta.'); return; }
    const b = $('btn-login');
    b.disabled = true;
    b.textContent = modoCriar ? 'Criando…' : 'Entrando…';
    erroLogin('');
    try {
      if (modoCriar) await nuvem.criarConta(nome, email, senha);
      else await nuvem.entrar(email, senha);
    } catch (e) {
      erroLogin(traduzErro(e));
    } finally {
      b.disabled = false;
      b.textContent = modoCriar ? 'Criar conta' : 'Entrar';
    }
  }

  $('btn-login').addEventListener('click', tentarEntrar);
  ['login-nome', 'login-email', 'login-senha'].forEach((id) => {
    $(id).addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); tentarEntrar(); }
    });
  });

  $('busca').addEventListener('input', renderLista);
  $('btn-nova').addEventListener('click', () => { $('novo-email').value = ''; abrirFolha('folha-nova'); });
  $('btn-ajustes').addEventListener('click', () => { atualizarNotificacao(); abrirFolha('folha-ajustes'); });
  $('btn-voltar').addEventListener('click', voltarLista);

  Array.prototype.forEach.call(document.querySelectorAll('[data-fechar]'), (b) => {
    b.addEventListener('click', () => fecharFolha(b.getAttribute('data-fechar')));
  });

  $('btn-criar-contato').addEventListener('click', async () => {
    const email = $('novo-email').value.trim();
    if (!email) { brinde('Digite o e-mail da pessoa.'); return; }
    if (email.toLowerCase() === String(eu.email || '').toLowerCase()) { brinde('Esse e-mail é o seu.'); return; }
    const b = $('btn-criar-contato');
    b.disabled = true;
    try {
      const p = await nuvem.buscarUsuario(email);
      if (!p) { brinde('Ninguém no CN com esse e-mail ainda.'); return; }
      pessoas[p.uid] = p;
      const cid = await nuvem.garantirConversa(eu.uid, p.uid);
      fecharFolha('folha-nova');
      $('novo-email').value = '';
      await abrirConversa(cid);
    } catch (e) {
      brinde('Não consegui abrir a conversa.');
    } finally {
      b.disabled = false;
    }
  });

  $('btn-enviar').addEventListener('click', enviarTextoAtual);
  $('campo-texto').addEventListener('input', autoAltura);
  $('campo-texto').addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); enviarTextoAtual(); }
  });

  $('btn-anexo').addEventListener('click', () => $('arquivo').click());
  $('arquivo').addEventListener('change', (ev) => {
    const f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (f) enviarFoto(f);
  });

  $('btn-mic').addEventListener('click', comecarGravacao);
  $('btn-cancelar-audio').addEventListener('click', () => pararGravacao(false));
  $('btn-enviar-audio').addEventListener('click', () => pararGravacao(true));

  $('btn-emoji').addEventListener('click', () => {
    const p = $('emoji-painel');
    p.classList.toggle('oculto');
  });

  $('btn-salvar-nome').addEventListener('click', async () => {
    const nome = $('ajuste-nome').value.trim();
    if (!nome) { brinde('Digite seu nome.'); return; }
    try {
      await nuvem.salvarNome(eu.uid, nome);
      eu.nome = nome;
      $('marca-sub').textContent = nome;
      $('ajuste-conta').innerHTML =
        '<div class="linha-info"><span>Nome</span><b>' + esc(nome) + '</b></div>' +
        '<div class="linha-info"><span>E-mail</span><b>' + esc(eu.email) + '</b></div>';
      brinde('Nome salvo.');
    } catch (e) {
      brinde('Não consegui salvar o nome.');
    }
  });

  $('btn-notificacao').addEventListener('click', async () => {
    if (!('Notification' in window)) { brinde('Este navegador não avisa.'); return; }
    if (Notification.permission === 'granted') { brinde('As notificações já estão ativadas.'); return; }
    if (Notification.permission === 'denied') { brinde('Libere as notificações nas configurações do navegador.'); return; }
    try { await Notification.requestPermission(); } catch (e) {}
    atualizarNotificacao();
  });

  $('btn-sair').addEventListener('click', sairDaConta);

  $('btn-perfil').addEventListener('click', () => {
    if (!aberta) return;
    const outro = outroDe(aberta);
    const p = pessoas[outro] || { nome: 'Contato' };
    $('perfil-avatar').innerHTML = avatarHtml(outro, p.nome, 88);
    $('perfil-nome').textContent = p.nome;
    $('perfil-sobre').textContent = p.email || 'No CN';
    const c = conversas.find((x) => x.id === aberta);
    const total = msgs.length;
    $('perfil-info').innerHTML =
      '<div class="linha-info"><span>Mensagens</span><b>' + total + '</b></div>' +
      '<div class="linha-info"><span>Conversa desde</span><b>' + (c && c.criadoEm ? diaDe(c.criadoEm) : 'hoje') + '</b></div>';
    abrirFolha('folha-perfil');
  });
}

function montarEmojis() {
  const lista = ['😀','😄','😁','😊','🙂','😉','😍','😘','😎','🤩','🤔','😅','😂','🤣','😢','😭','😡','😱','🥳','😴','👍','👏','🙏','💪','🤝','👋','❤️','🔥','✨','🎉','☕','🍞','🥐','🍩','🍫','🍬','🎵','📷','✅','⭐'];
  $('emoji-painel').innerHTML = lista.map((e) => '<button type="button">' + e + '</button>').join('');
  Array.prototype.forEach.call($('emoji-painel').querySelectorAll('button'), (b) => {
    b.addEventListener('click', () => {
      const t = $('campo-texto');
      t.value += b.textContent;
      autoAltura();
      t.focus();
    });
  });
}

/* ---------- início ---------- */

async function iniciar() {
  ligarEventos();
  montarEmojis();

  if (!nuvem.configurado()) {
    erroLogin('O servidor do CN não está configurado.');
    return;
  }

  try {
    await nuvem.conectar();
  } catch (e) {
    erroLogin('Não consegui falar com o servidor. Verifique a internet.');
    return;
  }

  nuvem.aoMudarSessao(async (user) => {
    if (user) {
      eu = {
        uid: user.uid,
        nome: user.displayName || String(user.email || '').split('@')[0],
        email: user.email
      };
      await entrarNoApp();
    } else {
      eu = null;
      if (pararConversas) { pararConversas(); pararConversas = null; }
      if (pararMsgs) { pararMsgs(); pararMsgs = null; }
      conversas = [];
      msgs = [];
      aberta = null;
      assinatura = '';
      vistos = {};
      mostrarTela('tela-login');
    }
  });
}

iniciar();
