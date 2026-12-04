// js/core/storage.js
// Favoritos en IndexedDB, sin librerías externas: antes se cargaba idb-keyval desde un CDN y, sin
// red en el primer uso, «Guardar» y «Mis favoritos» fallaban. Se usa la misma base y el mismo
// almacén que creaba idb-keyval («keyval-store» / «keyval»), así los favoritos ya guardados siguen ahí.
const DB_NAME = 'keyval-store';
const STORE = 'keyval';
const FAVORITES_KEY = 'mandala_favorites';

// Respaldo en memoria si el navegador no ofrece IndexedDB (modo privado antiguo, pruebas en Node)
const memStore = new Map();
let dbPromise = null;

function openDB() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME);
        req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => { dbPromise = null; reject(req.error); };
    });
    return dbPromise;
}

const done = (req) => new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
});

async function get(key) {
    const db = await openDB();
    if (!db) return memStore.get(key);
    return done(db.transaction(STORE, 'readonly').objectStore(STORE).get(key));
}

// Lee y escribe en una sola transacción, como update() de idb-keyval: dos guardados seguidos no se pisan
async function update(key, fn) {
    const db = await openDB();
    if (!db) { memStore.set(key, fn(memStore.get(key))); return; }
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const current = await done(store.get(key));
    store.put(fn(current), key);
    await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

export async function saveToFavorites(state, thumbnailDataUrl) {
    const entry = {
        id: Date.now(),
        date: new Date().toISOString(),
        state: JSON.parse(JSON.stringify(state)),
        thumbnail: thumbnailDataUrl || null,
    };
    await update(FAVORITES_KEY, (val) => [entry, ...(val || [])]);
    return entry;
}

export async function getFavorites() {
    return (await get(FAVORITES_KEY)) || [];
}

export async function deleteFavorite(id) {
    await update(FAVORITES_KEY, (val) => (val || []).filter(f => f.id !== id));
}
