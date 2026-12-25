// ===================== PENGATURAN =====================
const firebaseConfig = {
    apiKey: "AIzaSyBDuAd5zooBl9FJJvE3q88RQyAX_c5oPNQ",
    authDomain: "trafstore.firebaseapp.com",
    projectId: "trafstore",
    storageBucket: "trafstore.firebasestorage.app",
    messagingSenderId: "862497364314",
    appId: "1:862497364314:web:bc82a715469990a5b17b63"
};
// >>>>>> UBAH SANDI DI SINI <<<<<<
const ACC_PASSWORD = 'cantakethis';   // Sandi ACC (bisa Owner & Kasir)
const CALC_PASSWORD = 'ariu';  // Sandi Kalkulator (khusus Owner, silakan ganti)
// =======================================================

const $ = (id) => document.getElementById(id);
const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const dot = (v) => (v || '').replace(':', '.');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// ---------- hitung slot / sisa ----------
// Jaseb: 1 slot = 1 hari (semua sesi di hari itu ikut). Pesanan lain: hitungan pcs.
const isJaseb = (o) => o.section === 'Jaseb';
const totalOf = (o) => isJaseb(o) ? (Number(o.hari) || 1) : (Number(o.qty) || 1);
const dayTaken = (o, d) => (o.workers || []).reduce((a, w) => a + ((w.hari || []).includes(d) ? (Number(w.jumlah) || Number(o.jumlah) || 0) : 0), 0);
const daySisa = (o, d) => Math.max(0, (Number(o.jumlah) || 0) - dayTaken(o, d));
const fullDays = (o) => Array.from({ length: totalOf(o) }, (_, i) => i + 1).filter(d => daySisa(o, d) === 0).length;
const takenOf = (o) => isJaseb(o) ? fullDays(o) : (o.workers || []).reduce((a, w) => a + (Number(w.jumlah) || 0), 0);
const sisaOf = (o) => Math.max(0, totalOf(o) - takenOf(o));
const sisaLabel = (o) => (isJaseb(o) ? 'Slot tersedia ' : 'Sisa ') + sisaOf(o) + '/' + totalOf(o) + (isJaseb(o) ? '' : ' pcs');

// ---------- database ----------
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
let orders = [], loaded = false, errMsg = '', onChange = () => {};
db.collection('orders').orderBy('createdAt', 'desc').onSnapshot(snap => {
    orders = snap.docs.map(d => Object.assign({}, d.data(), { code: d.id }));
    loaded = true; errMsg = '';
    onChange();
}, err => {
    errMsg = 'Tidak bisa membaca pesanan. Cek aturan database (Rules) di Firebase.';
    console.error(err);
    onChange();
});
const by = (s) => orders.filter(o => (o.status || 'baru') === s);

// ---------- kerangka halaman (desain simple, popup sandi, toast) ----------
function shell() {
    document.body.insertAdjacentHTML('afterbegin', `
    <main id="app" class="max-w-3xl mx-auto px-4 py-8 pb-16 space-y-5"></main>
    <div id="pw-modal" class="hidden fixed inset-0 z-[100] items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
        <div class="bg-white w-full max-w-xs rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 text-center">
            <div class="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl mx-auto">
                <i class="fa-solid fa-lock"></i>
            </div>
            <div>
                <h2 class="text-base font-bold text-slate-900">Sandi Owner</h2>
                <p class="text-xs text-slate-500 mt-1">Masukkan sandi owner untuk melanjutkan</p>
            </div>
            <input id="pw-input" type="password" autocomplete="off" placeholder="Sandi"
                class="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-center text-sm font-bold focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition">
            <p id="pw-err" class="hidden text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xl">Sandi salah.</p>
            <div class="grid grid-cols-2 gap-2.5 pt-1">
                <button type="button" onclick="closePw()" class="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold text-xs border border-slate-200 transition">Batal</button>
                <button type="button" onclick="submitPw()" class="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition">Lanjut</button>
            </div>
        </div>
    </div>
    <div id="toast" class="hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-[110] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg"></div>`);
    $('pw-input').addEventListener('keydown', e => { if (e.key === 'Enter') submitPw(); });
}

function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    setTimeout(() => t.classList.add('hidden'), 2500);
}

let pwCallback = null;
let pwTarget = ACC_PASSWORD;
function askPw(cb, targetPw = ACC_PASSWORD) {
    pwCallback = cb;
    pwTarget = targetPw;
    $('pw-input').value = '';
    $('pw-err').classList.add('hidden');
    const m = $('pw-modal');
    m.classList.remove('hidden');
    m.classList.add('flex');
    $('pw-input').focus();
}
const askCalcPw = (cb) => askPw(cb, CALC_PASSWORD);
function closePw() {
    const m = $('pw-modal');
    m.classList.add('hidden');
    m.classList.remove('flex');
    pwCallback = null;
}
function submitPw() {
    if ($('pw-input').value === pwTarget) {
        const cb = pwCallback;
        closePw();
        if (cb) cb();
    } else {
        $('pw-err').classList.remove('hidden');
        $('pw-input').value = '';
        $('pw-input').focus();
    }
}

// ---------- aksi ke database ----------
function updateJob(code, fields, msg) {
    db.collection('orders').doc(code).update(fields)
        .then(() => toast(msg))
        .catch(e => toast('Gagal: ' + e.message));
}
const approve = (code) => updateJob(code, { status: 'kosong', approvedAt: new Date().toISOString() }, 'Job disetujui, masuk Job Kosong');
const finish = (code) => updateJob(code, { status: 'selesai', doneAt: new Date().toISOString() }, 'Job ditandai selesai');
const trashJob = (code) => updateJob(code, { status: 'sampah', trashedAt: new Date().toISOString() }, 'Job dipindah ke Tong Sampah');
const restoreJob = (code) => updateJob(code, { status: 'baru', workers: [] }, 'Job dikembalikan ke Job Pending');
function deleteJob(code) {
    db.collection('orders').doc(code).delete()
        .then(() => toast('Job dihapus permanen'))
        .catch(e => toast('Gagal: ' + e.message));
}

// pick: array nomor hari (Jaseb) atau angka jumlah (pesanan lain)
function takeJob(code, nama, pick, jumlah) {
    const ref = db.collection('orders').doc(code);
    return db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw new Error('Job tidak ditemukan.');
        const o = snap.data();
        if (o.status !== 'kosong') throw new Error('Job ini sudah tidak tersedia.');
        const w = { nama, at: new Date().toISOString() };
        if (isJaseb(o)) {
            if (pick.some(d => daySisa(o, d) < jumlah)) throw new Error('Sisa slot baru saja berubah. Cek lagi jumlahnya.');
            w.hari = pick;
            w.jumlah = jumlah;
        } else {
            const sisa = sisaOf(o);
            if (pick > sisa) throw new Error('Jumlah melebihi sisa (' + sisa + ').');
            w.jumlah = pick;
        }
        const workers = (o.workers || []).concat([w]);
        const upd = { workers };
        if (sisaOf(Object.assign({}, o, { workers })) === 0) upd.status = 'proses';
        tx.update(ref, upd);
        return upd.status === 'proses';
    });
}

// ---------- komponen tampilan (DESAIN SIMPLE & BERSIH) ----------
function row(k, v) {
    const r = el('div', 'flex justify-between items-start gap-3 py-0.5');
    r.appendChild(el('span', 'text-slate-500 text-xs flex-shrink-0', k));
    r.appendChild(el('span', 'font-semibold text-slate-800 text-xs text-right break-words whitespace-pre-wrap min-w-0', String(v)));
    return r;
}

function detailBox(o) {
    const box = el('div', 'p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5');
    const r = [];
    const shown = new Set([
        'code', 'status', 'createdAt', 'approvedAt', 'doneAt', 'trashedAt',
        'workers', 'section', 'wa', 'total', 'approx',
        'namaList', 'jumlah', 'jenis', 'hari', 'sesi', 'sesiTimes', 'addons', 'screenshoot',
        'item', 'qty', 'nama', 'ukuran', 'muse', 'museList', 'muses', 'tambahanMuse',
        'theme', 'warna', 'waktu', 'detail', 'detailLainnya', 'catatan', 'note'
    ]);

    if (isJaseb(o)) {
        r.push(['Nama list', o.namaList], ['Jumlah grup', o.jumlah + ' grup (' + o.jenis + ')'], ['Durasi', o.hari + ' hari × ' + o.sesi + ' sesi']);
        (o.sesiTimes || []).forEach((t, i) => r.push(['Sesi ' + (i + 1), dot(t.start) + ' - ' + dot(t.end) + (t.inrush ? ' (Inrush)' : '')]));
        r.push(['Add-on', (o.addons && o.addons.length) ? o.addons.join(', ') : 'Tidak ada']);
        if (o.screenshoot) r.push(['Screenshoot', o.screenshoot]);
    } else {
        r.push(['Item', o.item], ['Jumlah', (o.qty || 1) + 'x'], ['Nama', o.nama]);
        if (o.ukuran) r.push(['Ukuran', o.ukuran]);

        // Tampilkan Muse & Name (lengkap) baik berupa array maupun string
        const museVal = o.museList || o.muses || o.muse;
        if (museVal) {
            const museText = Array.isArray(museVal)
                ? museVal.filter(Boolean).map((m, i) => '#' + (i + 1) + ' ' + m).join('\n')
                : String(museVal);
            if (museText.trim()) r.push(['Muse & Name', museText]);
        }
        if (o.tambahanMuse) r.push(['Tambahan Muse', o.tambahanMuse]);

        if (o.theme) r.push(['Theme', o.theme]);
        if (o.warna) r.push(['Warna', o.warna]);
        if (o.waktu) r.push(['Waktu', o.waktu]);

        // Tampilkan Detail lainnya / Catatan
        const detailVal = o.detailLainnya || o.detail || o.catatan || o.note;
        if (detailVal) r.push(['Detail lainnya', detailVal]);
    }

    // Tampilkan SEMUA field tambahan lainnya yang mungkin dikirim dari form orderdua.html
    Object.keys(o).forEach(k => {
        if (shown.has(k)) return;
        const v = o[k];
        if (v === null || v === undefined || v === '') return;
        const label = k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/^./, s => s.toUpperCase());
        if (Array.isArray(v)) {
            const filtered = v.filter(x => x !== null && x !== undefined && String(x).trim() !== '');
            if (filtered.length) r.push([label, filtered.map((x, i) => '#' + (i + 1) + ' ' + (typeof x === 'object' ? JSON.stringify(x) : x)).join('\n')]);
        } else if (typeof v === 'object') {
            const entries = Object.entries(v).filter(([_, val]) => val !== null && val !== '');
            if (entries.length) r.push([label, entries.map(([ek, ev]) => ek + ': ' + ev).join('\n')]);
        } else {
            r.push([label, v]);
        }
    });

    r.push(['WhatsApp', o.wa], ['Total', fmtRp(o.total) + (o.approx ? '+' : '')]);
    r.forEach(([k, v]) => box.appendChild(row(k, v)));
    return box;
}

function workersBox(o) {
    const ws = o.workers || [];
    if (!ws.length) return null;
    const box = el('div', 'p-3.5 rounded-xl bg-blue-50/70 border border-blue-100 space-y-1.5');
    box.appendChild(el('p', 'text-[11px] font-bold uppercase tracking-wider text-blue-700', 'Worker yang mengambil'));
    ws.forEach(w => box.appendChild(row(w.nama, w.hari ? (w.jumlah ? w.jumlah + ' ' + o.jenis + ' · ' : '') + 'Hari ' + w.hari.join(', ') : w.jumlah + ' pcs')));
    return box;
}
function waLink(wa) {
    let n = String(wa || '').replace(/\D/g, '');
    if (n.startsWith('0')) n = '62' + n.slice(1);
    return 'https://wa.me/' + n;
}
function btn(cls, text, fn) {
    const b = el('button', cls, text);
    b.type = 'button';
    b.onclick = fn;
    return b;
}
const REDBTN = 'bg-white hover:bg-red-50 text-red-600 border border-red-200 font-semibold transition';

function jobCard(o, mode) {
    const c = el('div', 'bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4');
    const head = el('div', 'flex items-start justify-between gap-2 pb-3 border-b border-slate-100');
    const l = el('div', 'min-w-0');
    l.appendChild(el('p', 'text-base font-extrabold tracking-wider text-blue-600', o.code));
    l.appendChild(el('p', 'text-[11px] text-slate-400 mt-0.5', new Date(o.createdAt).toLocaleString('id-ID')));
    head.appendChild(l);
    if (mode === 'kosong' || mode === 'proses') {
        head.appendChild(el('span', 'flex-shrink-0 px-3 py-1 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700 border border-blue-200', sisaLabel(o)));
    }
    c.appendChild(head);
    c.appendChild(detailBox(o));
    const wb = workersBox(o);
    if (wb) c.appendChild(wb);

    if (mode === 'pending') {
        const a = el('div', 'grid grid-cols-3 gap-2.5 pt-1');
        a.appendChild(btn('col-span-2 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm transition', 'ACC Job', () => askPw(() => approve(o.code))));
        a.appendChild(btn('py-3 rounded-xl text-sm ' + REDBTN, 'Buang', () => askPw(() => trashJob(o.code))));
        c.appendChild(a);
    } else if (mode === 'kosong') {
        c.classList.add('cursor-pointer', 'hover:border-blue-400', 'transition');
        c.onclick = () => { location.href = 'ambil.html?kode=' + encodeURIComponent(o.code); };
        c.appendChild(el('p', 'text-center text-xs font-bold text-blue-600 pt-1', 'Tekan untuk pilih slot →'));
    } else if (mode === 'sampah') {
        const a = el('div', 'grid grid-cols-2 gap-2.5 pt-1');
        a.appendChild(btn('py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold transition', 'Kembalikan ke Pending', () => askPw(() => restoreJob(o.code))));
        a.appendChild(btn('py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition', 'Hapus Permanen', () => askPw(() => deleteJob(o.code))));
        c.appendChild(a);
    } else {
        const w = el('a', 'block py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold text-center shadow-sm transition', 'Chat Pelanggan (WhatsApp)');
        w.href = waLink(o.wa); w.target = '_blank'; w.rel = 'noopener';
        c.appendChild(w);
        if (mode === 'proses') {
            const a = el('div', 'pt-1');
            a.appendChild(btn('w-full py-2.5 rounded-xl text-xs ' + REDBTN, 'Buang', () => askPw(() => trashJob(o.code))));
            c.appendChild(a);
        }
    }
    return c;
}

function pageHead(title, sub) {
    const w = el('div', 'space-y-3');
    const back = el('a', 'inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-blue-600 bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm transition', '← Beranda');
    back.href = 'index.html';
    w.appendChild(back);
    const card = el('div', 'bg-white rounded-2xl border border-slate-200 shadow-sm px-5 py-4');
    card.appendChild(el('h2', 'text-lg sm:text-xl font-bold text-slate-900', title));
    if (sub) card.appendChild(el('p', 'text-xs text-slate-500 mt-0.5', sub));
    w.appendChild(card);
    return w;
}
function banner(app) {
    if (errMsg) app.appendChild(el('p', 'text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl', errMsg));
}

const MENU = [
    { id: 'pending', title: 'Job Pending', desc: 'Menunggu persetujuan owner', status: 'baru' },
    { id: 'kosong', title: 'Job Kosong', desc: 'Sudah disetujui, siap diambil worker', status: 'kosong' },
    { id: 'proses', title: 'Job Proses', desc: 'Sedang dikerjakan worker', status: 'proses' },
    { id: 'selesai', title: 'Job Selesai', desc: 'Job yang sudah beres', status: 'selesai' },
    { id: 'sampah', title: 'Tong Sampah', desc: 'Job yang tidak dikerjakan', status: 'sampah' },
    { id: 'gaji', title: 'Kalkulator Gaji', desc: 'Hitung gaji worker', status: null }
];

// ================= HALAMAN =================
function pageHome() {
    shell();
    onChange = () => {
        const app = $('app');
        app.innerHTML = '';
        banner(app);
        const grid = el('div', 'grid grid-cols-1 gap-3');
        MENU.forEach(m => {
            const a = el('a', 'flex items-center justify-between gap-4 px-5 py-4 rounded-2xl bg-white border border-slate-200 shadow-sm hover:border-blue-400 active:scale-[0.99] transition');
            a.href = m.id + '.html';
            const t = el('span', 'min-w-0 flex-1');
            t.appendChild(el('span', 'block text-sm sm:text-base font-bold text-slate-900', m.title));
            t.appendChild(el('span', 'block text-xs text-slate-500 font-medium mt-0.5', m.desc));
            a.appendChild(t);
            if (m.status) a.appendChild(el('span', 'flex-shrink-0 min-w-[2.25rem] text-center px-3 py-1 rounded-full bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold', loaded ? String(by(m.status).length) : '…'));
            grid.appendChild(a);
        });
        app.appendChild(grid);
    };
    onChange();
}

function pageList(id) {
    shell();
    const m = MENU.find(x => x.id === id);
    onChange = () => {
        const app = $('app');
        app.innerHTML = '';
        banner(app);
        app.appendChild(pageHead(m.title, m.desc));
        if (!loaded) { app.appendChild(el('p', 'text-center text-xs text-slate-400 py-10 bg-white rounded-2xl border border-slate-200', 'Memuat pesanan...')); return; }
        const list = by(m.status);
        if (!list.length) app.appendChild(el('p', 'text-center text-xs text-slate-400 py-10 bg-white rounded-2xl border border-slate-200', 'Belum ada job di sini.'));
        list.forEach(o => app.appendChild(jobCard(o, id)));
    };
    onChange();
}

function pageGaji() {
    shell();
    const app = $('app');
    app.appendChild(pageHead('Kalkulator Gaji', 'Hitung gaji worker'));
    const c = el('div', 'bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-2');
    c.appendChild(el('p', 'text-3xl', '🧮'));
    c.appendChild(el('p', 'text-sm font-bold text-slate-900', 'Segera hadir'));
    c.appendChild(el('p', 'text-xs text-slate-500', 'Isi kalkulator gaji akan ditambahkan nanti.'));
    app.appendChild(c);
}

function pageAmbil() {
    shell();
    const code = new URLSearchParams(location.search).get('kode');
    let built = false, done = false, cur = null;
    const picked = new Set();
    let chipBox, statEls, sisaEl;

    onChange = () => {
        if (done) return;
        const app = $('app');
        if (!loaded) { app.textContent = 'Memuat...'; return; }
        const o = orders.find(x => x.code === code);
        if (!o || (o.status || 'baru') !== 'kosong') {
            app.innerHTML = '';
            banner(app);
            app.appendChild(pageHead('Ambil Job'));
            app.appendChild(el('p', 'text-center text-xs text-slate-400 py-10 bg-white rounded-2xl border border-slate-200', 'Job ini sudah tidak tersedia.'));
            const a = el('a', 'block text-center text-xs font-bold text-blue-600', '← Kembali ke Job Kosong');
            a.href = 'kosong.html';
            app.appendChild(a);
            built = false;
            return;
        }
        cur = o;
        if (!built) { build(app, o); built = true; }
        refresh(o);
    };

    function build(app, o) {
        app.innerHTML = '';
        banner(app);
        const back = el('a', 'inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-blue-600 bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm transition', '← Job Kosong');
        back.href = 'kosong.html';
        app.appendChild(back);

        const top = el('div', 'bg-white rounded-2xl border-2 border-slate-900 p-5 shadow-sm');
        top.appendChild(el('p', 'text-[11px] font-bold uppercase tracking-wider text-blue-600', o.code));
        top.appendChild(el('h2', 'text-xl font-extrabold text-slate-900 mt-1 break-words', isJaseb(o) ? o.namaList : o.item));
        top.appendChild(el('p', 'text-xs font-semibold text-slate-500 mt-1', isJaseb(o) ? o.jumlah + ' grup · ' + o.jenis : (o.nama || '')));
        app.appendChild(top);

        const info = el('div', 'bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3');
        info.appendChild(detailBox(o));
        const wb = workersBox(o);
        if (wb) info.appendChild(wb);
        app.appendChild(info);

        const f = el('div', 'bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4');
        const err = el('p', 'hidden text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xl');
        const cls = 'w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-semibold focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition';
        const field = (label, input) => { const d = el('div'); d.appendChild(el('label', 'block text-xs font-semibold text-slate-700 mb-1.5', label)); d.appendChild(input); return d; };
        const nama = el('input', cls); nama.type = 'text'; nama.placeholder = 'Nama kamu';
        nama.oninput = () => err.classList.add('hidden');
        f.appendChild(field('Nama Worker', nama));

        let jum = null;
        if (isJaseb(o)) {
            statEls = {};
            const stats = el('div', 'grid grid-cols-3 gap-2.5 text-center');
            [['jenis', o.jenis || 'LPM', 'text-slate-900'], ['total', 'Slot tersedia', 'text-blue-600'], ['free', 'Slot tersisa', 'text-emerald-600']].forEach(([k, label, c2]) => {
                const b = el('div', 'p-3 rounded-xl bg-slate-50 border border-slate-200');
                b.appendChild(el('p', 'text-[11px] font-semibold text-slate-500', label));
                statEls[k] = el('p', 'text-xl font-extrabold mt-0.5 ' + c2, k === 'jenis' ? (o.jumlah || 0) : '0');
                b.appendChild(statEls[k]);
                stats.appendChild(b);
            });
            f.appendChild(stats);
            const d = el('div');
            d.appendChild(el('label', 'block text-xs font-semibold text-slate-700 mb-1.5', 'Pilih Hari (1 hari = semua sesi di hari itu)'));
            chipBox = el('div', 'flex flex-wrap gap-2');
            d.appendChild(chipBox);
            d.appendChild(el('p', 'text-[11px] text-slate-400 mt-2', 'Sesi mengikuti pesanan dan tidak bisa diubah.'));
            f.appendChild(d);
        } else {
            jum = el('input', cls); jum.type = 'number'; jum.min = 1; jum.value = 1;
            jum.oninput = () => err.classList.add('hidden');
            sisaEl = el('label', 'block text-xs font-semibold text-slate-700 mb-1.5');
            const d = el('div'); d.appendChild(sisaEl); d.appendChild(jum);
            f.appendChild(d);
        }
        f.appendChild(err);

        const b = btn('w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm transition', isJaseb(o) ? 'Ambil Slot' : 'Ambil Pesanan', () => {
            const fail = (m) => { err.textContent = m; err.classList.remove('hidden'); };
            const n = nama.value.trim();
            if (!n) return fail('Nama worker wajib diisi.');
            let pick;
            if (isJaseb(cur)) {
                if (!picked.size) return fail('Pilih minimal 1 hari.');
                pick = Array.from(picked).sort((x, y) => x - y);
            } else {
                pick = /^\d+$/.test(jum.value.trim()) ? parseInt(jum.value, 10) : 0;
                if (pick < 1) return fail('Jumlah minimal 1.');
                if (pick > sisaOf(cur)) return fail('Jumlah melebihi sisa (' + sisaOf(cur) + ').');
            }
            b.disabled = true;
            takeJob(code, n, pick).then(toProses => {
                done = true;
                toast('Berhasil diambil');
                setTimeout(() => { location.href = toProses ? 'proses.html' : 'kosong.html'; }, 600);
            }).catch(e => { b.disabled = false; fail(e.message); });
        });
        f.appendChild(b);
        app.appendChild(f);
        chipBox && (chipBox._err = err);
    }

    function refresh(o) {
        if (!isJaseb(o)) { sisaEl.textContent = 'Jumlah yang diambil (sisa ' + sisaOf(o) + ' dari ' + totalOf(o) + ' pcs)'; return; }
        const taken = {};
        (o.workers || []).forEach(w => (w.hari || []).forEach(d => { taken[d] = w.nama; }));
        picked.forEach(d => { if (taken[d]) picked.delete(d); });
        const total = totalOf(o), filled = Object.keys(taken).length;
        statEls.jenis.textContent = o.jumlah || 0;
        statEls.total.textContent = total;
        statEls.free.textContent = total - filled;
        chipBox.innerHTML = '';
        for (let d = 1; d <= total; d++) {
            if (taken[d]) {
                const locked = el('button', 'px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-400 cursor-not-allowed opacity-75', 'Hari ' + d + ' · ' + taken[d]);
                locked.type = 'button';
                locked.disabled = true;
                chipBox.appendChild(locked);
                continue;
            }
            const on = picked.has(d);
            chipBox.appendChild(btn('px-3.5 py-2 rounded-xl text-[11px] font-bold border transition ' + (on ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'), 'Hari ' + d, () => {
                on ? picked.delete(d) : picked.add(d);
                if (chipBox._err) chipBox._err.classList.add('hidden');
                refresh(cur);
            }));
        }
    }
    onChange();
}