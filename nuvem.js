/* CN · camada de servidor (Firebase: login, banco em tempo real e mídia) */

const BASE = './fb/';

let _app = null;
let _auth = null;
let _db = null;
let _m = null;

export async function conectar() {
  if (_db) return;
  const [appMod, authMod, fsMod] = await Promise.all([
    import(BASE + 'firebase-app.js'),
    import(BASE + 'firebase-auth.js'),
    import(BASE + 'firebase-firestore.js')
  ]);
  _m = { appMod, authMod, fsMod };
  _app = appMod.initializeApp(window.CN_CONFIG);
  _auth = authMod.getAuth(_app);
  _db = fsMod.getFirestore(_app);
}

export function configurado() {
  return !!(window.CN_CONFIG && window.CN_CONFIG.apiKey && window.CN_CONFIG.projectId);
}

/* ---------- sessão ---------- */

export function aoMudarSessao(cb) {
  return _m.authMod.onAuthStateChanged(_auth, cb);
}

export function usuarioAtual() {
  return _auth ? _auth.currentUser : null;
}

export async function criarConta(nome, email, senha) {
  const { createUserWithEmailAndPassword, updateProfile } = _m.authMod;
  const { doc, setDoc, serverTimestamp } = _m.fsMod;
  const cred = await createUserWithEmailAndPassword(_auth, email.trim(), senha);
  const limpo = nome.trim();
  try { await updateProfile(cred.user, { displayName: limpo }); } catch (e) {}
  await setDoc(doc(_db, 'usuarios', cred.user.uid), {
    nome: limpo,
    email: email.trim().toLowerCase(),
    criadoEm: serverTimestamp()
  }, { merge: true });
  return cred.user;
}

export async function entrar(email, senha) {
  const cred = await _m.authMod.signInWithEmailAndPassword(_auth, email.trim(), senha);
  return cred.user;
}

export async function sair() {
  await _m.authMod.signOut(_auth);
}

export async function salvarNome(uid, nome) {
  const { doc, setDoc } = _m.fsMod;
  await setDoc(doc(_db, 'usuarios', uid), { nome: nome.trim() }, { merge: true });
  if (_auth.currentUser) {
    try { await _m.authMod.updateProfile(_auth.currentUser, { displayName: nome.trim() }); } catch (e) {}
  }
}

/* ---------- pessoas ---------- */

export async function usuarioPorId(uid) {
  const { doc, getDoc } = _m.fsMod;
  const s = await getDoc(doc(_db, 'usuarios', uid));
  return s.exists() ? Object.assign({ uid }, s.data()) : { uid, nome: 'Contato' };
}

export async function buscarUsuario(email) {
  const { collection, query, where, getDocs, limit } = _m.fsMod;
  const alvo = String(email || '').trim().toLowerCase();
  if (!alvo) return null;
  const q = query(collection(_db, 'usuarios'), where('email', '==', alvo), limit(1));
  const s = await getDocs(q);
  if (s.empty) return null;
  const d = s.docs[0];
  return Object.assign({ uid: d.id }, d.data());
}

/* ---------- conversas ---------- */

export function idConversa(a, b) {
  return [a, b].sort().join('_');
}

export async function garantirConversa(uidA, uidB) {
  const { doc, setDoc } = _m.fsMod;
  const membros = [uidA, uidB].sort();
  const id = membros.join('_');
  await setDoc(doc(_db, 'conversas', id), {
    membros: membros,
    criadoEm: Date.now(),
    atualizadoEm: Date.now()
  }, { merge: true });
  return id;
}

export function ouvirConversas(uid, cb) {
  const { collection, query, where, onSnapshot } = _m.fsMod;
  const q = query(collection(_db, 'conversas'), where('membros', 'array-contains', uid));
  return onSnapshot(q, snap => {
    const lista = [];
    snap.forEach(d => lista.push(Object.assign({ id: d.id }, d.data())));
    cb(lista, null);
  }, err => cb([], err));
}

export function ouvirMensagens(cid, cb) {
  const { collection, query, orderBy, limit, onSnapshot } = _m.fsMod;
  const q = query(collection(_db, 'conversas', cid, 'mensagens'), orderBy('ts', 'asc'), limit(400));
  return onSnapshot(q, snap => {
    const lista = [];
    snap.forEach(d => lista.push(Object.assign({ id: d.id }, d.data())));
    cb(lista, null);
  }, err => cb([], err));
}

export async function marcarLida(cid, uid) {
  const { doc, updateDoc } = _m.fsMod;
  try {
    await updateDoc(doc(_db, 'conversas', cid), { ['naoLidas.' + uid]: 0 });
  } catch (e) {}
}

/* ---------- mensagens ---------- */

export async function enviarTexto(cid, de, para, texto) {
  const { collection, addDoc, doc, updateDoc, increment } = _m.fsMod;
  const agora = Date.now();
  await addDoc(collection(_db, 'conversas', cid, 'mensagens'), {
    de: de, tipo: 'texto', texto: texto, ts: agora
  });
  await updateDoc(doc(_db, 'conversas', cid), {
    ultimaMensagem: { de: de, tipo: 'texto', texto: texto, ts: agora },
    atualizadoEm: agora,
    ['naoLidas.' + para]: increment(1)
  });
}

export async function enviarMidia(cid, de, para, tipo, dados, dur) {
  const { collection, addDoc, doc, setDoc, updateDoc, increment } = _m.fsMod;
  const agora = Date.now();
  const midiaRef = doc(collection(_db, 'conversas', cid, 'midias'));
  await setDoc(midiaRef, { de: de, tipo: tipo, dados: dados, ts: agora });
  await addDoc(collection(_db, 'conversas', cid, 'mensagens'), {
    de: de, tipo: tipo, midiaId: midiaRef.id, dur: dur || 0, ts: agora
  });
  await updateDoc(doc(_db, 'conversas', cid), {
    ultimaMensagem: { de: de, tipo: tipo, texto: tipo === 'audio' ? 'Áudio' : 'Foto', ts: agora },
    atualizadoEm: agora,
    ['naoLidas.' + para]: increment(1)
  });
}

export async function carregarMidia(cid, midiaId) {
  const { doc, getDoc } = _m.fsMod;
  const s = await getDoc(doc(_db, 'conversas', cid, 'midias', midiaId));
  return s.exists() ? s.data() : null;
}
