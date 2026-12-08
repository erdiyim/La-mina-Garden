// ===== ANA SİTE VERİ KATMANI (salt okuma) =====
// Ana sayfa sadece okuma yaptığı için ~165 KiB'lık Firebase SDK yerine
// Firestore REST API kullanılıyor. Admin paneli firebase-config.js ile SDK'yı kullanmaya devam eder.
// main.js'in beklediği DataStore.getAll / DataStore.getSettings arayüzü korunur.

(function () {
    const PROJECT_ID = 'la-mina-garden';
    const API_KEY = 'AIzaSyDrsgqbkcquc3lY514hTjxCq0QwyUVCeXM';
    const BASE = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/(default)/documents/';

    // Firestore REST değer biçimini düz JS değerine çevir
    function fromValue(v) {
        if (!v) return null;
        if ('stringValue' in v) return v.stringValue;
        if ('integerValue' in v) return Number(v.integerValue);
        if ('doubleValue' in v) return v.doubleValue;
        if ('booleanValue' in v) return v.booleanValue;
        if ('timestampValue' in v) return v.timestampValue;
        if ('nullValue' in v) return null;
        if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
        if ('mapValue' in v) return fromFields(v.mapValue.fields || {});
        return null;
    }

    function fromFields(fields) {
        const out = {};
        Object.keys(fields).forEach(k => { out[k] = fromValue(fields[k]); });
        return out;
    }

    function getLocal(collection) {
        try {
            const stored = JSON.parse(localStorage.getItem('laminaData') || '{}');
            return stored[collection] || [];
        } catch (e) {
            return [];
        }
    }

    // Aynı koleksiyon birden çok yerde okunuyor (galeri, geri sayım); tek istek yeterli
    const cache = {};

    function fetchCollection(collection) {
        if (!cache[collection]) {
            cache[collection] = fetch(BASE + encodeURIComponent(collection) + '?pageSize=300&key=' + API_KEY)
                .then(res => {
                    if (!res.ok) throw new Error(res.status);
                    return res.json();
                })
                .then(json => (json.documents || [])
                    .map(doc => Object.assign({ id: doc.name.split('/').pop() }, fromFields(doc.fields || {}))));
        }
        return cache[collection];
    }

    window.DataStore = {
        async getAll(collection) {
            try {
                const docs = await fetchCollection(collection);
                return docs.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            } catch (e) {
                return getLocal(collection);
            }
        },

        async getSettings() {
            // settings/main belgesi yoksa doğrudan istek 404 verir ve konsola hata düşer;
            // koleksiyonu listelemek boşken de 200 döner.
            try {
                const docs = await fetchCollection('settings');
                const main = docs.find(d => d.id === 'main');
                if (main) return main;
            } catch (e) { /* yerel yedeğe düş */ }
            try {
                const stored = JSON.parse(localStorage.getItem('laminaData') || '{}');
                if (stored.settings) return stored.settings;
            } catch (e) { /* yoksay */ }
            return { phone: '0(545) 971 12 85', whatsapp: '905459711285', instagram: 'laminagarden' };
        }
    };
})();
