/* إطعام calculator — standalone static build. No framework, no build step. */
(function () {
    var D = window.DATA;
    var AR = '٠١٢٣٤٥٦٧٨٩';
    var dateLabel = '٣ ديسمبر ٢٠٢٦';
    var LANGS = [
        { id: 'ar', name: 'العربية (مصرية)', locale: 'ar-EG' },
        { id: 'en', name: 'English', locale: 'en-US' },
        { id: 'zh', name: '中文', locale: 'zh-CN' },
        { id: 'de', name: 'Deutsch', locale: 'de-DE' },
        { id: 'ru', name: 'Русский', locale: 'ru-RU' },
        { id: 'ms', name: 'Bahasa Melayu', locale: 'ms-MY' }
    ];
    function isAr(l) { return l === 'ar' || l === 'ar-SD'; }
    var LANG_IDS = LANGS.map(function (l) { return l.id; });
    function langInfo(id) { for (var i = 0; i < LANGS.length; i++) if (LANGS[i].id === id) return LANGS[i]; return LANGS[0]; }
    function safeGet(k) { try { return window.localStorage.getItem(k); } catch (err) { return null; } }
    function safeSet(k, v) { try { window.localStorage.setItem(k, v); } catch (err) {} }
    function initialLang() {
        var saved = safeGet('etaam_lang');
        if (saved && LANG_IDS.indexOf(saved) !== -1) return saved;
        return 'ar';
    }

    function toAr(s) { return String(s).replace(/[0-9]/g, function (d) { return AR[+d]; }).replace(/\./g, '٫'); }
    // Reads a number the way people type it: Arabic-Indic or Western digits, a dot or an
    // Arabic decimal mark, and a comma either as a decimal mark ("35,5") or as a thousands
    // separator ("1,250").
    function parseNum(s) {
        var t = String(s || '').replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); }).replace(/٫/g, '.').replace(/٬/g, ',').replace(/\s/g, '');
        t = t.replace(/[^\d.,]/g, '');
        if (!t) return null;
        var lastDot = t.lastIndexOf('.'), lastComma = t.lastIndexOf(',');
        if (lastDot !== -1 && lastComma !== -1) {
            if (lastComma > lastDot) t = t.replace(/\./g, '').replace(',', '.');
            else t = t.replace(/,/g, '');
        } else if (lastComma !== -1) {
            var parts = t.split(',');
            if (parts.length === 2 && parts[1].length > 0 && parts[1].length <= 2) t = parts[0] + '.' + parts[1];
            else t = t.replace(/,/g, '');
        }
        if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, '');
        var v = parseFloat(t);
        if (isNaN(v) || !isFinite(v) || v < 0) return null;
        return v;
    }
    function fmtNum(v, maxFrac) {
        var loc = langInfo(state.lang).locale;
        if (isAr(state.lang)) loc = 'en-US';
        var out;
        try { out = Number(v).toLocaleString(loc, { maximumFractionDigits: maxFrac }); }
        catch (err) { out = String(Math.round(v * 100) / 100); }
        return isAr(state.lang) ? toAr(out.replace(/,/g, '٬')) : out;
    }
    function qtyFmt(v) {
        var r = v >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
        return fmtNum(r, 1);
    }

    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function asciiDigits(str) {
        return String(str == null ? '' : str).replace(/[\u0660-\u0669]/g, function (d) {
            return String(d.charCodeAt(0) - 0x0660);
        });
    }
    function telHref(num) {
        var d = asciiDigits(num).replace(/[^0-9+]/g, '');
        if (d.charAt(0) === '+') return d;
        if (d.length <= 6) return d;                     // short codes like 19712
        if (d.indexOf('00') === 0) return '+' + d.slice(2);
        if (d.indexOf('20') === 0 && d.length >= 11) return '+' + d;
        if (d.charAt(0) === '0') return '+20' + d.slice(1);
        return '+' + d;
    }
    // Turns a directory phone string ("02-25210289 / 01121609957 (واتساب)") into
    // one tap-to-call link per number, keeping the labels around them as text.
    function phoneHtml(text) {
        var parts = String(text == null ? '' : text).split(/\s*\/\s*/);
        var any = false;
        var out = parts.map(function (p) {
            var m = p.match(/([\u0660-\u0669\d][\u0660-\u0669\d\-\s]*[\u0660-\u0669\d]|[\u0660-\u0669\d])/);
            if (!m) return esc(p);
            any = true;
            var raw = m[0].replace(/\s+$/, '');
            var before = p.slice(0, m.index);
            var after = p.slice(m.index + raw.length);
            return esc(dataLabel(before)) + '<a class="tel" href="tel:' + telHref(raw) + '" dir="ltr">' + esc(raw) + '</a>' + esc(dataLabel(after));
        }).join(' / ');
        return any ? out : esc(text);
    }
    // Phone labels such as (واتساب) or (خط ساخن) inside a directory number, translated in place.
    function dataLabel(text) {
        if (isAr(state.lang) || !text) return text;
        var map = DATA_I18N[state.lang] || {};
        var out = text;
        Object.keys(map).forEach(function (k) {
            if (k.length > 2 && /[\u0600-\u06FF]/.test(k) && out.indexOf(k) !== -1) out = out.split(k).join(map[k]);
        });
        return out;
    }
    var UI = window.UI || {};
    var DATA_I18N = window.DATA_I18N || {};
    // T(ar, en, zh, vars): the Arabic, English and Chinese strings sit next to each other in
    // the code; German, French, Russian, Spanish and Malay are looked up by the English text
    // in ui-i18n.js. {name} placeholders are filled from vars.
    function tr(lang, en) {
        var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(en);
        var dict = UI[lang];
        var v = dict ? dict[m[2]] : null;
        return v == null ? en : m[1] + v + m[3];
    }
    function trSd(ar, en) {
        var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(en);
        var dict = UI['ar-SD'];
        var v = dict ? dict[m[2]] : null;
        return v == null ? ar : m[1] + v + m[3];
    }
    function T(ar, en, zh, vars) {
        var lang = state.lang;
        var out = lang === 'ar' ? ar : lang === 'ar-SD' ? trSd(ar, en) : (lang === 'en' ? en : (lang === 'zh' ? zh : tr(lang, en)));
        if (vars) out = out.replace(/\{(\w+)\}/g, function (all, k) { return vars[k] != null ? vars[k] : all; });
        return out;
    }
    function dateStr() { return T('٣ ديسمبر ٢٠٢٦', '3 December 2026', '2026 年 12 月 3 日'); }
    // Data strings (meals, ideas, places) come translated from data-i18n.js.
    function DT(text) {
        if (text == null || text === '') return text;
        if (isAr(state.lang)) return text;
        var map = DATA_I18N[state.lang] || {};
        if (map[text] != null) return map[text];
        var en = DATA_I18N.en || {};
        return en[text] != null ? en[text] : text;
    }
    function num(n) { return isAr(state.lang) ? toAr(n) : String(n); }
    function convDigits(str) {
        return String(str).replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); });
    }
    // Phone labels such as (واتساب) or (خط ساخن) inside a directory number, translated in place.
    function dataLabel(text) {
        if (isAr(state.lang) || !text) return text;
        var map = DATA_I18N[state.lang] || {};
        var out = text;
        Object.keys(map).forEach(function (k) {
            if (k.length > 2 && /[\u0600-\u06FF]/.test(k) && out.indexOf(k) !== -1) out = out.split(k).join(map[k]);
        });
        return out;
    }
    function applyLang() {
        var lang = state.lang;
        var info = langInfo(lang);
        document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
        document.documentElement.dir = isAr(lang) ? 'rtl' : 'ltr';
        document.body.classList.toggle('is-ltr', !isAr(lang));
        document.title = T('حاسبة إطعام — طريق الجنة', 'Meal calculator — طريق الجنة', '供餐计算器 — طريق الجنة');
        var md = document.querySelector('meta[name="description"]');
        if (md) md.setAttribute('content', T('اختاري المكونات، واكتبي عدد الأفراد، والحاسبة تطلعلك الكميات والتكلفة الكلية وتكلفة الفرد.', 'Pick your ingredients, enter the number of people, and the calculator works out the quantities, the total cost and the cost per person.', '选择食材、输入人数，计算器会算出用量、总成本和每人成本。'));
        if (isAr(lang)) return;
        var walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT, null, false);
        var nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(function (n) {
            var raw = n.textContent;
            var conv = convDigits(raw);
            if (conv !== raw) n.textContent = conv;
        });
        var inputs = app.querySelectorAll('input');
        for (var i = 0; i < inputs.length; i++) {
            var v = inputs[i].value;
            var cv = convDigits(v);
            if (cv !== v) inputs[i].value = cv;
        }
    }
    function money(v) { return fmtNum(Math.round(v), 0); }
    function cur() { return T(' ج', ' EGP', ' 埃镑'); }

    function compById(id) { for (var i = 0; i < D.comps.length; i++) if (D.comps[i].id === id) return D.comps[i]; return null; }

    var state = { tab: location.hash === '#ready' ? 'ready' : 'home', presetId: 'custom', count: '١٠', meals: '١٠', prices: {}, included: { rice: true, chicken: true, beef: true, banana: true }, calculated: false, ideasOpen: false, ideaType: 'all', ideaSub: 'all', placeArea: 'all', placeKind: 'orphan', lang: initialLang() };
    var app = document.getElementById('app');
    var headLang = null;

    function preset() {
        for (var i = 0; i < D.presets.length; i++) if (D.presets[i].id === state.presetId) return D.presets[i];
        return D.presets[0];
    }
    function isCustom() { return state.presetId === 'custom'; }
    function active(c) { return !isCustom() || !!state.included[c.id]; }

    function homeLines() {
        var p = preset();
        var n = Math.min(100000, Math.max(1, parseNum(state.count) || 1));
        return p.items.map(function (id) {
            var c = compById(id);
            var base = p.mode === 'bag' ? (c.perBag || 0) : (c.per || 0);
            var qty = base * n;
            var priceStr = state.prices[c.id] != null ? state.prices[c.id] : (c.price != null ? String(c.price) : '');
            var unitPrice = parseNum(priceStr);
            var used = unitPrice != null ? unitPrice * qty : null;
            var packs = null, cash = null;
            if (c.packQty && c.packPrice) {
                packs = Math.max(1, Math.ceil(qty / c.packQty));
                cash = packs * c.packPrice;
            }
            return { c: c, qty: qty, priceStr: priceStr, unitPrice: unitPrice, used: used, packs: packs, cash: cash };
        });
    }

    function summaryTotals() {
        var p = preset();
        var n = Math.min(100000, Math.max(1, parseNum(state.count) || 1));
        var inc = homeLines().filter(function (l) { return active(l.c); });
        var used = inc.reduce(function (s, l) { return s + (l.used || 0); }, 0);
        var cash = inc.reduce(function (s, l) { return s + (l.cash != null ? l.cash : (l.used || 0)); }, 0);
        return {
            p: p, n: n, inc: inc, used: used, cash: cash,
            per: used / n,
            missing: inc.filter(function (l) { return l.unitPrice == null; }),
            hasPacks: inc.some(function (l) { return l.cash != null; })
        };
    }

    function summaryHtml() {
        var t = summaryTotals();
        var h = '<p class="sum-label">' + T('ملخص الحساب', 'SUMMARY', '汇总') + '</p>';
        h += '<div class="sum-row per"><span>' + (t.p.mode === 'bag' ? T('تكلفة الشنطة', 'per bag', '每袋成本') : T('للفرد', 'per person', '每人')) + '</span><strong data-sum-per>' + money(t.per) + cur() + '</strong></div>';
        h += '<div class="sum-row total"><span>' + (t.p.mode === 'bag' ? T('إجمالي {n} شنطة', 'total for {n} bags', '共 {n} 袋', { n: num(t.n) }) : T('إجمالي {n} فرد', 'total for {n} people', '共 {n} 人', { n: num(t.n) })) + '</span><strong data-sum-total>' + money(t.used) + cur() + '</strong></div>';
        if (t.hasPacks) h += '<div class="sum-row cash"><span>' + T('كاش الشراء (عبوات كاملة)', 'cash for full packs', '整包现金') + '</span><strong data-sum-cash>' + money(t.cash) + cur() + '</strong></div>';
        if (t.missing.length) h += '<p class="sum-miss" data-sum-miss>' + T('من غير: ', 'Missing: ', '缺少：') + t.missing.map(function (l) { return DT(l.c.name); }).join(T('، ', ', ', '、')) + T('. أدخلي سعره عشان يتحسب.', '. Enter a price so it counts.', '。输入价格即可计入。') + '</p>';
        h += '<p class="sum-note">' + T('تقدير بتاريخ {d}. عدّلي الأسعار على سوقك.', 'Sample prices from {d}. Edit them to match your market.', '{d} 的样本价，可按你的市场调整。', { d: dateStr() }) + '</p>';
        h += '<div class="sum-actions"><button type="button" class="btn btn-ghost" data-copy><span class="lbl-long">' + T('انسخي الحساب', 'Copy summary', '复制汇总') + '</span><span class="lbl-short">' + T('نسخ', 'Copy', '复制') + '</span></button></div>';
        return h;
    }

    // Step header with a numbered ring, so each of the three steps reads at a glance.
    function stepHead(n, text) {
        return '<p class="step-label"><span class="step-num">' + num(n) + '</span><span class="step-txt">' + text + '</span></p>';
    }
    function tabsHtml() {
        return '<div class="tabs" role="tablist">' +
            '<button type="button" class="tab" role="tab" data-tab="home" aria-selected="' + (state.tab === 'home') + '">' + T('من البيت', 'From home', '在家做') + '</button>' +
            '<button type="button" class="tab" role="tab" data-tab="ready" aria-selected="' + (state.tab === 'ready') + '">' + T('جاهزة أو حد بيعملها', 'Ready-made', '现成的') + '</button>' +
            '</div>';
    }

    function goBlock(labelText, inputId, inputLabel, inputValue) {
        var h = '<div class="calc-step">' + stepHead(3, T('العدد', 'How many', '数量'));
        h += '<div class="count-field"><label for="' + inputId + '">' + inputLabel + '</label>';
        h += '<input id="' + inputId + '" inputmode="numeric" value="' + esc(inputValue) + '"></div>';
        h += '<button type="button" class="btn btn-primary calc-go" id="calc-go">' + T('احسب لي', 'Calculate', '计算') + '</button>';
        h += '<p class="calc-go-note">' + (state.calculated
            ? T('النتيجة تحت، وبتتحدّث لوحدها لو غيّرتي أي حاجة.', 'The result is below and updates by itself if you change anything.', '结果在下方，改动后会自动更新。')
            : T('دوسي «احسب لي» وتطلعلك الكميات والتكلفة تحت.', 'Tap Calculate and the quantities and cost appear below.', '点“计算”，用量和成本会显示在下方。')) + '</p>';
        h += '</div>';
        return h;
    }

    function renderHomeSteps() {
        var p = preset();
        var h = '';

        h += '<div class="calc-step">' + stepHead(1, T('اختاري الطريقة', 'Choose the way', '选择方式'));
        h += '<h3 class="calc-h">' + T('هتعمليها إزاي؟', 'How will you do it?', '你打算怎么做？') + '</h3>';
        h += tabsHtml();
        h += '<p class="help">' + T('«من البيت» بنحسب المكونات والكميات، و«جاهزة أو حد بيعملها» بنراجع فيها الأماكن الموثقة قبل ما ننشر أي رقم.', '“From home” works out ingredients and quantities; “Ready-made” will list verified places once we have checked them.', '“在家做”按食材和用量计算；“现成的”将在核实后列出可核实的地点。') + '</p>';
        h += '</div>';

        h += '<div class="calc-step">' + stepHead(2, T('اختاري المكونات', 'Choose the ingredients', '选择食材'));
        h += '<h3 class="calc-h">' + T('هتعملي إيه؟', 'What will you make?', '你打算做什么？') + '</h3>';
        h += '<p class="help">' + T('علّمي على المكونات اللي هتستخدميها، والكميات بتتظبط لوحدها على عدد الأفراد.', 'Tick the ingredients you will use; the quantities follow the number of people on their own.', '勾选要用的食材，用量会随人数自动调整。') + '</p>';
        h += '<div class="picks">';
        p.items.forEach(function (id) {
            var c = compById(id);
            if (!c) return;
            var on = !!state.included[c.id];
            var q = (c.per || 0) * Math.min(100000, Math.max(1, parseNum(state.count) || 1));
            h += '<label class="pick' + (on ? ' is-on' : '') + '" data-pick="' + c.id + '">';
            h += '<input type="checkbox" data-toggle="' + c.id + '"' + (on ? ' checked' : '') + '>';
            h += '<span class="pick-name">' + esc(DT(c.name)) + '</span>';
            h += '<span class="pick-qty" data-pick-qty="' + c.id + '">' + qtyFmt(q) + ' ' + esc(DT(c.unit)) + '</span>';
            h += '</label>';
        });
        h += '</div>';
        if (p.hint) h += '<p class="help">' + esc(DT(p.hint)) + '</p>';
        h += '</div>';

        h += goBlock('', 'count', p.mode === 'bag' ? T('عدد الشنط', 'Number of bags', '袋数') : T('عدد الأفراد', 'Number of people', '人数'), state.count);
        return h;
    }

    function renderHomeResult() {
        if (!state.calculated) return '';
        var p = preset();
        var lines = homeLines();
        var h = '';
        h += '<div class="result-head"><p class="eyebrow">' + T('النتيجة', 'RESULT', '结果') + '</p><h2>' + (p.mode === 'bag' ? T('تكلفة الشنط', 'Cost of the bags', '食品袋成本') : T('تكلفة الإطعام', 'Cost of the feeding', '供餐成本')) + '</h2></div>';
        h += '<div class="calc-grid"><div id="calc-main">';

        h += '<div class="block"><p class="step-label">' + T('المكونات والأسعار', 'INGREDIENTS AND PRICES', '食材与价格') + '</p>';
        h += '<p class="help">' + T('الكميات محسوبة على عدد الأفراد، والأسعار عينات بتاريخها، عدّلي أي سعر حسب سوقك.', 'Quantities follow the number of people, and prices are dated samples, so change any price to your own market.', '用量按人数计算，价格是带日期的样本价，可按你的市场修改。') + '</p>';

        h += '<div class="lines">';
        lines.forEach(function (l) {
            if (!active(l.c)) return;
            h += '<div class="line" data-line="' + l.c.id + '">';
            h += '<div class="line-head">';
            h += '<span class="line-name">' + esc(DT(l.c.name)) + '</span>';
            h += '<span class="line-qty" data-qty>' + qtyFmt(l.qty) + ' ' + esc(DT(l.c.unit)) + (l.c.est ? T(' (تقدير)', ' (estimate)', '（估计）') : '') + '</span>';
            h += '</div><div class="line-body">';
            h += '<input class="price" dir="ltr" inputmode="decimal" data-price="' + l.c.id + '" value="' + esc(l.priceStr) + '" placeholder="' + esc(T('السعر', 'Price', '价格')) + '" aria-label="' + esc(T('سعر الوحدة بالجنيه', 'Unit price in Egyptian pounds', '单价（埃及镑）')) + '">';
            h += '<span class="line-unit">' + T('ج / ', 'EGP / ', '埃镑 / ') + esc(DT(l.c.unit)) + '</span>';
            h += '<span class="line-cost" data-cost>' + (l.used != null ? money(l.used) + cur() : T('بدون سعر', 'no price', '无价格')) + '</span>';
            h += '</div>';
            h += '<div class="line-note" data-note>' + esc(DT(l.c.priceLabel)) + (l.packs ? ' · ' + T('هتشتري ', 'buy ', '需买 ') + num(l.packs) + ' ' + esc(DT(l.c.packUnit)) + ' (' + money(l.cash) + cur() + ')' : '') + '</div>';
            h += '</div>';
        });
        h += '</div></div>';

        h += '</div><aside class="summary">' + summaryHtml() + '</aside></div>';
        return h;
    }

    function updateHomeTotals() {
        var lines = homeLines();
        lines.forEach(function (l) {
            var lineEl = app.querySelector('[data-line="' + l.c.id + '"]');
            if (!lineEl) return;
            lineEl.querySelector('[data-qty]').textContent = qtyFmt(l.qty) + ' ' + DT(l.c.unit) + (l.c.est ? T(' (تقدير)', ' (estimate)', '（估计）') : '');
            lineEl.querySelector('[data-cost]').textContent = l.used != null ? money(l.used) + cur() : T('بدون سعر', 'no price', '无价格');
            lineEl.querySelector('[data-note]').textContent = DT(l.c.priceLabel) + (l.packs ? ' · ' + T('هتشتري ', 'buy ', '需买 ') + num(l.packs) + ' ' + DT(l.c.packUnit) + ' (' + money(l.cash) + cur() + ')' : '');
        });
        var t = summaryTotals();
        var per = app.querySelector('[data-sum-per]');
        var total = app.querySelector('[data-sum-total]');
        if (per) per.textContent = money(t.per) + cur();
        if (total) total.textContent = money(t.used) + cur();
        var cashEl = app.querySelector('[data-sum-cash]');
        if (cashEl) cashEl.textContent = money(t.cash) + cur();
        var missEl = app.querySelector('[data-sum-miss]');
        if (missEl) missEl.textContent = t.missing.length ? T('من غير: ', 'Missing: ', '缺少：') + t.missing.map(function (l) { return DT(l.c.name); }).join(T('، ', ', ', '、')) + T('. أدخلي سعره عشان يتحسب.', '. Enter a price so it counts.', '。输入价格即可计入。') : '';
    }

    function sellerCard(s) {
        var picked = String(s.n) === String(state.readyId);
        var h = '<article class="card seller' + (picked ? ' is-picked' : '') + '" data-ready="' + s.n + '" role="button" tabindex="0" aria-pressed="' + (picked ? 'true' : 'false') + '">';
        h += '<h3 class="name">' + esc(DT(s.meal)) + '</h3>';
        var meta = [];
        if (s.location) meta.push(esc(DT(s.location)));
        meta.push(s.delivers === 'yes' ? T('بيوصّل للبيت', 'delivers to your home', '可送到家') : T('التوصيل مش مؤكد', 'delivery not confirmed', '送货未确认'));
        h += '<p class="seller-meta">' + meta.join(' · ') + '</p>';
        h += '<div class="card-foot"><span class="price-tag">' + (s.priceText ? esc(DT(s.priceText)) : T('السعر عند التواصل', 'price on request', '价格请咨询')) + '</span></div></article>';
        return h;
    }

    function sellerOption(s) {
        var price = s.priceText ? esc(DT(s.priceText)) : T('السعر عند التواصل', 'price on request', '价格请咨询');
        return '<option value="' + esc(s.n) + '"' + (String(state.readyId) === String(s.n) ? ' selected' : '') + '>' + esc(DT(s.meal)) + ' — ' + price + '</option>';
    }

    function selectedSeller() {
        var L = D.sellers || [];
        for (var i = 0; i < L.length; i++) if (String(L[i].n) === String(state.readyId)) return L[i];
        return L[0] || null;
    }

    function renderReadySteps() {
        var main = [], soft = [];
        (D.sellers || []).forEach(function (s) { (s.delivers === 'yes' ? main : soft).push(s); });
        var compact = window.matchMedia && window.matchMedia('(max-width: 979px)').matches;
        var h = '';
        h += '<div class="calc-step">' + stepHead(1, T('اختاري الطريقة', 'Choose the way', '选择方式'));
        h += '<h3 class="calc-h">' + T('هتعمليها إزاي؟', 'How will you do it?', '你打算怎么做？') + '</h3>';
        h += tabsHtml();
        h += '<p class="help">' + T('«من البيت» بنحسب المكونات والكميات، و«جاهزة أو حد بيعملها» وجبات جاهزة وأسعارها من جروب «أفكار إطعام».', '“From home” works out ingredients and quantities; “Ready-made” lists ready meals and their prices from the «Meal ideas» group.', '“在家做”按食材和用量计算；“现成的”列出「供餐点子」群组里的现成餐食及价格。') + '</p></div>';
        if (compact) {
            h += '<div class="calc-step">' + stepHead(2, T('اختاري الوجبة', 'Choose the meal', '选择餐食'));
            h += '<select class="seller-pick" id="seller-pick" aria-label="' + T('اختاري الوجبة', 'Choose the meal', '选择餐食') + '">';
            h += '<optgroup label="' + T('بيوصّلوا للبيت', 'Deliver to your home', '可送到家') + '">' + main.map(sellerOption).join('') + '</optgroup>';
            if (soft.length) h += '<optgroup label="' + T('لسه محدش جربها', 'No one has tried these yet', '还没有人试过') + '">' + soft.map(sellerOption).join('') + '</optgroup>';
            h += '</select>';
            h += '<p class="help">' + T('اختاري من القايمة، والسعر والتوصيل بيظهروا تحت في النتيجة.', 'Pick from the list; the price and delivery show in the result below.', '从列表中选择，价格和送货信息会显示在下方结果中。') + '</p>';
            h += '</div>';
        } else {
            h += '<div class="calc-step">' + stepHead(2, T('اختاري الوجبة', 'Choose the meal', '选择餐食'));
            h += '<div class="cards-scroll">';
            h += '<h3 class="calc-h">' + T('بيوصّلوا للبيت', 'Deliver to your home', '可送到家') + ' <span class="count-pill">' + num(main.length) + '</span></h3>';
            h += '<div class="cards">';
            main.forEach(function (s) { h += sellerCard(s); });
            h += '</div>';
            if (soft.length) {
                h += '<h3 class="calc-h soft-h">' + T('لسه محدش جربها', 'No one has tried these yet', '还没有人试过') + ' <span class="count-pill">' + num(soft.length) + '</span></h3>';
                h += '<p class="help">' + T('التوصيل مش مؤكد، اسأليهم قبل ما تحسبي.', 'Delivery is not confirmed; ask before you calculate.', '送货未确认，计算前请先询问。') + '</p>';
                h += '<div class="cards">';
                soft.forEach(function (s) { h += sellerCard(s); });
                h += '</div>';
            }
            h += '</div></div>';
        }
        h += goBlock('عدد الوجبات', 'meals', T('عدد الوجبات', 'Number of meals', '份数'), state.meals);
        return h;
    }

    function renderReadyResult() {
        if (!state.calculated) return '';
        var s = selectedSeller();
        if (!s) return '';
        var n = Math.max(1, parseNum(state.meals) || 1);
        var total = s.price != null ? s.price * n : null;
        var meta = [];
        if (s.location) meta.push(esc(DT(s.location)));
        meta.push(s.delivers === 'yes' ? T('بيوصّل للبيت', 'delivers to your home', '可送到家') : T('التوصيل مش مؤكد', 'delivery not confirmed', '送货未确认'));
        var h = '<div class="result-head"><p class="eyebrow">' + T('النتيجة', 'RESULT', '结果') + '</p><h2>' + T('حساب الوجبة الجاهزة', 'Ready meal total', '现成餐食合计') + '</h2></div>';
        h += '<div class="ready-result">';
        h += '<h3>' + esc(DT(s.meal)) + '</h3>';
        h += '<p class="rr-meta">' + meta.join(' · ') + '</p>';
        h += '<div class="rr-rows">';
        h += '<div class="rr-row"><span>' + T('سعر الوجبة', 'price per meal', '每份价格') + '</span><strong>' + (s.price != null ? money(s.price) + cur() : T('السعر عند التواصل', 'price on request', '价格请咨询')) + '</strong></div>';
        h += '<div class="rr-row"><span>' + T('عدد الوجبات', 'meals', '份数') + '</span><strong>' + num(n) + '</strong></div>';
        h += '<div class="rr-row total"><span>' + T('الإجمالي', 'total', '合计') + '</span><strong>' + (total != null ? money(total) + cur() : '—') + '</strong></div>';
        h += '</div>';
        if (s.delivers !== 'yes') h += '<p class="sum-miss">' + T('اسألي عن التوصيل للبيت قبل ما تحسبي ميزانيتك.', 'Ask about home delivery before you budget.', '做预算前先确认是否送到家。') + '</p>';
        h += '<p class="sum-note">' + T('السعر من بوست في الجروب بتاريخ ٣ ديسمبر ٢٠٢٦. أكدي السعر قبل التحويل.', 'Price from a post in the group, 3 December 2026. Confirm the price before paying.', '价格来自群组帖子，2026 年 12 月 3 日。付款前请确认价格。') + '</p>';
        h += '</div>';
        return h;
    }

    function refreshResult() {
        var el = document.getElementById('calc-result');
        if (!el) return;
        el.innerHTML = state.tab === 'home' ? renderHomeResult() : renderReadyResult();
    }

    // Charity-places finder: pick an area and a kind of place, and only the places that
    // match are listed. Any combination we have not verified yet says so instead of guessing.
    var PLACE_AREAS = ['مدينة نصر', 'مصر الجديدة', 'المعادي وزهراء المعادي', 'المقطم', 'التجمع الخامس', '٦ أكتوبر', 'الشيخ زايد', 'وسط البلد'];
    var PLACE_KINDS = [
        { id: 'orphan', ar: 'دار أيتام', en: 'Orphanage', zh: '孤儿院' },
        { id: 'elderly', ar: 'دار مسنين', en: 'Elderly home', zh: '养老院' },
        { id: 'students', ar: 'سكن طالبات', en: 'Student housing', zh: '女生宿舍' }
    ];

    function placesFor(kind, area) {
        var src = kind === 'orphan'
            ? (D.orphanages || [])
            : (D.places || []).filter(function (x) { return x.kind === kind; });
        if (area === 'all') return src;
        return src.filter(function (x) { return x.area === area; });
    }

    function placeCard(o) {
        var detail = [DT(o.address), o.kids && o.kids !== 'غير معلن' ? T('عدد الأطفال: ', 'Children: ', '儿童人数：') + DT(o.kids) : null, DT(o.notes)].filter(Boolean).join(' · ');
        var noPhone = !o.phone || o.phone.indexOf('لم أجد') !== -1;
        var h = '<div class="orph"><div class="name">' + esc(DT(o.name)) + '</div>';
        if (detail) h += '<div class="detail">' + esc(detail) + '</div>';
        h += '<span class="phone' + (noPhone ? ' none' : '') + '">' + (noPhone ? T('لم أجد رقما موثوقا', 'no verified number found', '未找到可靠电话') : phoneHtml(o.phone)) + '</span></div>';
        return h;
    }

    function placesBodyHtml() {
        var list = placesFor(state.placeKind, state.placeArea);
        var h = '';
        h += '<div class="filter-row"><p class="filter-label">' + T('المنطقة', 'Area', '地区') + '</p><div class="chips">';
        h += '<button type="button" class="chip' + (state.placeArea === 'all' ? ' is-on' : '') + '" data-place-area="all">' + T('كل المناطق', 'All areas', '所有地区') + '</button>';
        PLACE_AREAS.forEach(function (a) {
            h += '<button type="button" class="chip' + (state.placeArea === a ? ' is-on' : '') + '" data-place-area="' + esc(a) + '">' + esc(DT(a)) + '</button>';
        });
        h += '</div></div>';
        h += '<div class="filter-row"><p class="filter-label">' + T('النوع', 'Type', '类型') + '</p><div class="chips">';
        PLACE_KINDS.forEach(function (k) {
            h += '<button type="button" class="chip' + (state.placeKind === k.id ? ' is-on' : '') + '" data-place-kind="' + k.id + '">' + T(k.ar, k.en, k.zh) + '</button>';
        });
        h += '</div></div>';

        if (!list.length) {
            h += '<div class="soon"><p class="soon-title">' + T('جاري البحث عن أماكن موثقة', 'Looking for verified places', '正在寻找可核实的地点') + '</p>';
            h += '<p class="help">' + T('مفيش مكان موثق عندنا في التقسيمة دي لحد دلوقتي، وبنراجع الأماكن وأرقامها قبل ما ننشرها.', 'We have no verified place in this combination yet; we check every place and number before publishing it.', '这个组合暂时没有可核实的地点；我们会在公布前核实每个地点和电话。') + '</p></div>';
        } else {
            h += '<p class="places-count">' + T('لقينا {n} مكان', 'Found {n} places', '找到 {n} 个地点', { n: num(list.length) }) + '</p>';
            h += '<div class="areas">';
            var areas = [];
            list.forEach(function (o) { if (areas.indexOf(o.area) === -1) areas.push(o.area); });
            areas.forEach(function (a) {
                h += '<div class="area"><h3>' + esc(DT(a)) + '</h3><div class="area-list">';
                list.filter(function (o) { return o.area === a; }).forEach(function (o) { h += placeCard(o); });
                h += '</div></div>';
            });
            h += '</div>';
        }
        return h;
    }

    function renderPlaces() {
        var h = '';
        h += '<div class="section-head"><div><p class="eyebrow">' + T('وجهي إطعامك', 'DELIVER YOUR MEAL', '把餐送出去') + '</p><h2>' + T('أماكن موثقة تستقبل إطعامك', 'Verified places that take your meals', '可核实的供餐去处') + '</h2></div></div>';
        h += '<p class="lede">' + T('اختاري المنطقة ونوع المكان، وشوفي الأماكن الموثقة اللي تقدر تسلمي فيها الوجبات بنفسك، أو تخصصي يوم إطعام لمناسبة حلوة: عيد ميلاد، ذكرى، نجاح.', 'Pick an area and a kind of place to see verified places where you can hand the meals over yourself, or dedicate a feeding day to a happy occasion: a birthday, an anniversary, a graduation.', '选择地区和地点类型，查看可核实的去处：可以亲自送餐，也可以把供餐日献给值得纪念的日子。') + '</p>';
        h += '<div id="places-body">' + placesBodyHtml() + '</div>';
        h += '<div class="callout"><strong>' + T('اتصلي قبل الزيارة', 'Call before you visit', '探访前先打电话') + '</strong><p>' + T('أرقام دور الأيتام من أدلة عامة قديمة، وأرقام دور المسنين وسكن الطالبات من صفحاتها على Google Maps (٣ ديسمبر ٢٠٢٦). اتصلي واكدي العنوان والعدد قبل ما تجهزي.', 'Orphanage numbers come from older public directories; elderly homes and student housing come from their Google Maps listings (3 December 2026). Call and confirm the address and the headcount before you prepare.', '孤儿院电话来自较早的公开名录；养老院与女生宿舍电话来自其 Google Maps 列表（2026 年 12 月 3 日）。准备前请打电话确认地址和人数。') + '</p></div>';
        return h;
    }

    function render() {
        var h = '';
        h += '<header class="site-head"><div class="wrap">';
        h += '<a class="brandmark" href="#top"><img class="brand-logo" src="assets/logo-mark.png" alt="طريق الجنة"></a>';
        h += '<nav class="site-nav"><a href="#ideas">' + T('أفكار إطعام', 'Meal ideas', '供餐点子') + '</a><a href="#calculator">' + T('الحاسبة', 'Calculator', '计算器') + '</a><a href="#orphanages">' + T('أماكن موثقة', 'Verified places', '可核实地点') + '</a></nav>';
        h += '<button type="button" class="lang-btn" id="lang-open" aria-haspopup="dialog" aria-label="' + esc(T('اختاري اللغة', 'Choose a language', '选择语言')) + ' (' + esc(langInfo(state.lang).name) + ')">';
        h += '<svg class="lang-ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
        h += '<span class="lang-cur">' + esc(langInfo(state.lang).name) + '</span></button>';
        h += '</div></header>';

        h += '<main id="top">';

        h += '<section class="hero"><div class="wrap"><div class="hero-grid">';
        h += '<div class="hero-copy"><p class="eyebrow">' + T('حاسبة إطعام', 'Meal calculator', '供餐计算器') + '</p>';
        h += '<h1>' + T('اعرفي تكلفة إطعامك قبل ما تبدأي', 'Know your feeding cost before you start', '开始供餐之前，先算清成本') + '</h1>';
        h += '<p class="lede">' + T('اختاري المكونات، اكتبي عدد الأفراد، والحاسبة تطلعلك الكميات وتكلفة الفرد والإجمالي. الأسعار عينات بتاريخها وتتعدل بإيدك على سوقك.', 'Pick your ingredients, enter the number of people, and the calculator works out the quantities, the cost per person and the total. Prices are dated samples you can edit to match your market.', '选择食材、输入人数，计算器会算出用量、每人成本和总额。价格是有日期的样本价，可以按你的市场价格修改。') + '</p>';
        h += '<div class="hero-facts"><span>' + num((D.ideas || []).length) + T(' فكرة', ' ideas', ' 个点子') + '</span><span>' + num((D.orphanages || []).length + (D.places || []).length) + T(' مكان موثق', ' verified places', ' 个可核实地点') + '</span><span>' + T('أسعار {d}', 'Prices {d}', '价格 {d}', { d: dateStr() }) + '</span></div>';
        h += '<div class="hero-actions"><a class="btn btn-primary" href="#calculator">' + T('ابدئي الحساب', 'Start calculating', '开始计算') + '</a><a class="btn btn-ghost" href="#ideas">' + T('أفكار إطعام جاهزة', 'Ready-made ideas', '现成供餐点子') + '</a><a class="btn btn-ghost" href="#orphanages">' + T('أماكن قريبة منك', 'Places near you', '附近的去处') + '</a></div>';
        h += '</div>';
        h += '</div></div></section>';

        h += '<section class="section" id="calculator"><div class="wrap">';
        h += '<div class="section-head"><div><p class="eyebrow">' + T('الحاسبة', 'Calculator', '计算器') + '</p><h2 class="calc-title">' + T('احسبي إطعامك في ٣ خطوات', 'Calculate your feeding in 3 steps', '三步算出供餐成本') + '</h2></div></div>';
        h += '<div class="calc-card">';
        h += state.tab === 'home' ? renderHomeSteps() : renderReadySteps();
        h += '</div>';
        h += '<div id="calc-result" aria-live="polite">' + (state.tab === 'home' ? renderHomeResult() : renderReadyResult()) + '</div>';
        h += '</div></section>';

        h += renderIdeas();

        h += '<section class="section" id="orphanages"><div class="wrap">' + renderPlaces() + '</div></section>';

        h += '<div class="wrap"><p class="closing">' + T('الأسعار عينات مؤرخة ' + dateLabel + ' من جروب «أفكار إطعام» ومصادر سوق عامة، مش أسعار لحظية. مفيش طلب أو دفع بيحصل من الصفحة دي.', 'Prices are dated samples from the «Meal ideas» group and public market sources, not live prices. No order or payment happens on this page.', '价格是来自「供餐点子」群组和公开市场来源的样本价，不是实时价格。本页不下单、不付款。') + '</p></div>';
        h += '</main>';

        h += '<footer class="site-foot"><div class="wrap">';
        h += '<div class="foot-grid">';
        h += '<div><p class="foot-brand">' + T('طريق الجنة إطعام', 'طريق الجنة', '通往天堂之路') + '</p><p>' + T('حاسبة بسيطة تساعدك تعرفي تكلفة وجبات الإطعام وتوصلها لمستحقيها. طريق الجنة.', 'A simple calculator that helps you work out the cost of feeding meals and get them to the people who need them. طريق الجنة.', '一个简单的计算器，帮你算清供餐成本，并把餐送到需要的人手里。طريق الجنة.') + '</p></div>';
        h += '<div><h4>' + T('الحاسبة', 'Calculator', '计算器') + '</h4><ul><li><a href="#calculator">' + T('من البيت', 'From home', '在家做') + '</a></li><li><a href="#calculator">' + T('جاهزة أو حد بيعملها', 'Ready-made', '现成的') + '</a></li></ul></div>';
        h += '<div><h4>' + T('المصادر', 'Sources', '来源') + '</h4><ul><li>' + T('جروب «أفكار إطعام»', 'The «Meal ideas» group', '「供餐点子」群组') + '</li><li>' + T('أسعار سوق عامة', 'Public market prices', '公开市场价') + '</li><li>' + T('أدلة الجمعيات والدور', 'Charity and home directories', '协会与机构名录') + '</li></ul></div>';
        h += '</div>';
        h += '<div class="foot-base"><span>© ' + num(2026) + ' طريق الجنة</span><span>' + T('آخر تحديث للأسعار: {d}', 'Prices last updated: {d}', '价格最后更新：{d}', { d: dateStr() }) + '</span></div>';
        h += '</div></footer>';

        // Swap only what changed. Re-creating the sticky header on every pick made the logo
        // flicker and the page jump under the reader's thumb on mobile.
        var holder = document.createElement('div');
        holder.innerHTML = h;
        var keepY = window.pageYOffset || 0;
        var newHead = holder.querySelector('.site-head');
        var newMain = holder.querySelector('main');
        var newFoot = holder.querySelector('footer');
        var oldHead = app.querySelector('.site-head');
        if (!oldHead) {
            app.appendChild(newHead);
        } else if (headLang !== state.lang) {
            oldHead.replaceWith(newHead);
        }
        headLang = state.lang;
        var oldMain = app.querySelector('main');
        if (oldMain) oldMain.replaceWith(newMain); else app.appendChild(newMain);
        var oldFoot = app.querySelector('footer');
        if (oldFoot) oldFoot.replaceWith(newFoot); else app.appendChild(newFoot);
        window.scrollTo(0, keepY);
        if (state.tab === 'home' && state.calculated) updateHomeTotals();
        applyLang();
    }

    // Ideas: top-level tabs by food type, with a second level of meat / chicken / fish inside وجبات,
    // and the real experiences of the group as their own tab, split by what the experience is.
    var IDEA_TYPES = ['توزيعات', 'شنط', 'وجبات', 'ساندوتشات', 'بوكس', 'حلويات', 'فواكه'];
    var IDEA_SUBS = ['لحم', 'فراخ', 'سمك'];
    var EXP_SUBS = ['شنط', 'وجبات', 'تركيبات'];

    function ideaCard(x) {
        var ready = x.src === 'ready';
        var h = '<article class="idea">';
        h += '<span class="idea-src' + (ready ? ' is-ready' : '') + '">' +
            (ready ? T('من حد بيعملها', 'Someone sells it ready', '现成有人做') : T('من البيت', 'From home', '自家做')) + '</span>';
        h += '<h4>' + esc(DT(x.name)) + '</h4>';
        if (x.contents) h += '<p class="idea-contents">' + esc(DT(x.contents)) + '</p>';
        if (x.costText) h += '<span class="price-tag">' + esc(DT(x.costText)) + '</span>';
        return h + '</article>';
    }
    // A real experience from the group: what one member actually fed, and what it cost her.
    function expCard(d) {
        var h = '<article class="idea is-exp">';
        h += '<span class="idea-src is-exp">' + T('من الجروب', 'From the group', '来自群组') + '</span>';
        h += '<h4>' + esc(DT(d.name)) + '</h4>';
        if (d.note) h += '<p class="idea-contents">' + esc(DT(d.note)) + '</p>';
        if (d.priceText) {
            h += '<span class="price-tag">' + esc(DT(d.priceText)) + '</span>';
        } else {
            h += '<span class="price-tag is-missing">' + T('من غير إجمالي', 'no total given', '未给总额') + '</span>';
            if (d.extra) h += '<p class="idea-extra">' + esc(DT(d.extra)) + '</p>';
        }
        return h + '</article>';
    }
    function expCaption() {
        return T('تجارب أعضاء جروب «أفكار إطعام» بتاريخ ٣ ديسمبر ٢٠٢٦، بتكلفتها زي ما كتبوها. الأسعار بتتغير مع السوق.',
            'Experiences shared by members of the «Meal ideas» group on 3 December 2026, each with the cost its own member wrote. Prices change with the market.',
            '「供餐点子」群组成员在 2026 年 12 月 3 日分享的经验，成本按分享者本人写下的金额。价格随市场变化。');
    }
    function ideaTab(value, label, count, on, attr) {
        return '<button type="button" class="idea-tab' + (on ? ' is-on' : '') + '" ' + attr + '="' + value + '"' +
            ' aria-pressed="' + (on ? 'true' : 'false') + '">' + label + '<span class="idea-tab-n">' + num(count) + '</span></button>';
    }
    function renderIdeas() {
        var ideas = (D.ideas || []);
        var exps = (D.diy || []);
        if (!ideas.length) return '';
        var types = IDEA_TYPES.filter(function (t) {
            return ideas.some(function (x) { return x.type === t; });
        });
        var expCats = EXP_SUBS.filter(function (c) {
            return exps.some(function (d) { return d.cat === c; });
        });
        var cheapIdeas = ideas.filter(function (x) { return x.priceFrom != null; });
        var cheapExps = exps.filter(function (d) { return d.price != null; });
        var cheapCount = cheapIdeas.length + cheapExps.length;
        var charityCount = ideas.filter(function (x) { return x.charity; }).length;
        var totalCount = ideas.length + exps.length;
        var cur = state.ideaType === 'cheap' && cheapCount ? 'cheap'
            : (state.ideaType === 'charity' && charityCount ? 'charity'
            : (state.ideaType === 'exp' && exps.length ? 'exp'
            : (types.indexOf(state.ideaType) !== -1 ? state.ideaType : 'all')));
        var subs = IDEA_SUBS.filter(function (sb) {
            return ideas.some(function (x) { return x.type === 'وجبات' && x.sub === sb; });
        });
        var subList = cur === 'exp' ? expCats : subs;
        var sub = subList.indexOf(state.ideaSub) !== -1 ? state.ideaSub : 'all';

        var h = '<section class="section" id="ideas"><div class="wrap">';
        h += '<div class="section-head ideas-head"><div><p class="eyebrow">' + T('أفكار إطعام', 'Meal ideas', '供餐点子') + '</p><h2>' + T('أفكار إطعام جاهزة', 'Ready-made meal ideas', '现成的供餐点子') + '</h2></div></div>';
        h += '<p class="lede">' + T('أفكار من جروب «أفكار إطعام» — كل فكرة بمكوناتها، والسعر لو كان مكتوب في البوست.', 'Ideas from the «Meal ideas» Facebook group — each with its contents and a price only where the post had one.', '来自「供餐点子」Facebook 群组的点子——每项都有内容，只有原帖写了价格时才显示价格。') + '</p>';
        h += '<button type="button" class="btn btn-primary ideas-toggle" id="ideas-toggle" aria-expanded="' + (state.ideasOpen ? 'true' : 'false') + '" aria-controls="ideas-body">' +
            (state.ideasOpen
                ? T('اخفي الأفكار', 'Hide the ideas', '收起点子')
                : T('اعرضي {n} فكرة', 'Show the {n} ideas', '查看 {n} 个点子', { n: num(totalCount) })) +
            ' <span class="ideas-toggle-arrow">' + (state.ideasOpen ? '▲' : '▼') + '</span></button>';
        h += '<div id="ideas-body"' + (state.ideasOpen ? '' : ' hidden') + '>';

        h += '<div class="idea-tabs" role="group" aria-label="' + T('نوع الفكرة', 'Idea type', '点子类型') + '">';
        h += ideaTab('all', T('الكل', 'All', '全部'), totalCount, cur === 'all', 'data-idea');
        types.forEach(function (t) {
            var n = ideas.filter(function (x) { return x.type === t; }).length;
            h += ideaTab(t, esc(DT(t)), n, cur === t, 'data-idea');
        });
        if (charityCount) {
            h += '<button type="button" class="idea-tab is-charity' + (cur === 'charity' ? ' is-on' : '') + '" data-idea="charity" aria-pressed="' + (cur === 'charity') + '">' +
                T('أفكار للخير', 'Ideas for good', '行善点子') + '<span class="idea-tab-n">' + num(charityCount) + '</span></button>';
        }
        if (exps.length) {
            h += '<button type="button" class="idea-tab is-exp' + (cur === 'exp' ? ' is-on' : '') + '" data-idea="exp" aria-pressed="' + (cur === 'exp') + '">' +
                T('تجارب حقيقية', 'Real experiences', '真实经验') + '<span class="idea-tab-n">' + num(exps.length) + '</span></button>';
        }
        if (cheapCount) {
            h += '<button type="button" class="idea-tab is-cheap' + (cur === 'cheap' ? ' is-on' : '') + '" data-idea="cheap" aria-pressed="' + (cur === 'cheap') + '">' +
                T('أطعم بأقل تكلفة', 'Feed for less', '最低成本供餐') + '<span class="idea-tab-n">' + num(cheapCount) + '</span></button>';
        }
        h += '</div>';

        if (cur === 'وجبات' || cur === 'exp') {
            var pool = cur === 'exp' ? exps : ideas.filter(function (x) { return x.type === 'وجبات'; });
            h += '<div class="idea-tabs is-sub" role="group" aria-label="' +
                (cur === 'exp' ? T('نوع التجربة', 'Kind of experience', '经验类型') : T('نوع الوجبة', 'Meal type', '餐食类型')) + '">';
            h += ideaTab('all', T('الكل', 'All', '全部'), pool.length, sub === 'all', 'data-idea-sub');
            subList.forEach(function (sb) {
                var n = cur === 'exp'
                    ? exps.filter(function (d) { return d.cat === sb; }).length
                    : pool.filter(function (x) { return x.sub === sb; }).length;
                h += ideaTab(sb, esc(DT(sb)), n, sub === sb, 'data-idea-sub');
            });
            h += '</div>';
        }

        if (D.highlight && cur === 'all') {
            h += '<div class="highlight"><p class="hl-label">' + T('تجربة تستاهل', 'WORTH READING', '值得一看') + '</p>';
            h += '<h3>' + esc(DT(D.highlight.title)) + '</h3><p>' + esc(DT(D.highlight.body)) + '</p></div>';
        }

        if (cur === 'all') {
            types.forEach(function (t) {
                var list = ideas.filter(function (x) { return x.type === t; });
                h += '<div class="block"><div class="cat-head"><h3>' + esc(DT(t)) + '</h3><span class="count-pill">' + num(list.length) + '</span></div><div class="idea-grid">';
                list.forEach(function (x) { h += ideaCard(x); });
                h += '</div></div>';
            });
            if (exps.length) {
                h += '<div class="block"><div class="cat-head"><h3>' + T('تجارب حقيقية', 'Real experiences', '真实经验') + '</h3><span class="count-pill">' + num(exps.length) + '</span></div><div class="idea-grid">';
                exps.forEach(function (d) { h += expCard(d); });
                h += '</div><p class="caption">' + expCaption() + '</p></div>';
            }
        } else if (cur === 'charity') {
            var good = ideas.filter(function (x) { return x.charity; });
            h += '<p class="help">' + T('أفكار أصحابها كاتبين إنها صدقة أو خير أو توزيع على أسر وأطفال.', 'Ideas whose own posts frame them as charity or giving.', '发帖人自己写明是施舍或行善的点子。') + '</p>';
            h += '<div class="idea-grid is-single">';
            good.forEach(function (x) { h += ideaCard(x); });
            h += '</div>';
        } else if (cur === 'exp') {
            var expList = sub === 'all' ? exps : exps.filter(function (d) { return d.cat === sub; });
            h += '<p class="help">' + T('اللي أعضاء الجروب طلعوه فعلاً من جيبهم، بمكوناته وتكلفته زي ما كتبها صاحب التجربة.', 'What group members actually paid out of their own pocket, with the contents and the cost each of them wrote down.', '群组成员实际自掏腰包做的事，含内容与本人写下的成本。') + '</p>';
            h += '<div class="idea-grid">';
            expList.forEach(function (d) { h += expCard(d); });
            h += '</div>';
            if (!expList.length) h += '<p class="help">' + T('مفيش تجارب في النوع ده لحد دلوقتي.', 'No experiences in this kind yet.', '这一类暂时没有经验。') + '</p>';
            h += '<p class="caption">' + expCaption() + '</p>';
        } else if (cur === 'cheap') {
            var cheap = cheapIdeas.map(function (x) { return { p: x.priceFrom, html: ideaCard(x) }; })
                .concat(cheapExps.map(function (d) { return { p: d.price, html: expCard(d) }; }))
                .sort(function (a, b) { return a.p - b.p; });
            h += '<p class="help">' + T('أفكار وتجارب مكتوب فيها سعر، مرتبة من الأرخص للأغلى. الأسعار زي ما كتبها أصحابها، مش عروض لحظية.', 'Ideas and experiences with a stated price, cheapest first. Prices are as their own posters wrote them, not live offers.', '写明价格的点子与经验，按从低到高排序。价格按发布者原文，不是实时报价。') + '</p>';
            h += '<div class="idea-grid is-single">';
            cheap.forEach(function (c) { h += c.html; });
            h += '</div>';
        } else {
            var list = ideas.filter(function (x) { return x.type === cur; });
            if (cur === 'وجبات' && sub !== 'all') list = list.filter(function (x) { return x.sub === sub; });
            h += '<div class="idea-grid is-single">';
            list.forEach(function (x) { h += ideaCard(x); });
            h += '</div>';
            if (!list.length) h += '<p class="help">' + T('مفيش أفكار في النوع ده لحد دلوقتي.', 'No ideas in this type yet.', '这一类暂时没有点子。') + '</p>';
        }
        h += '</div></div></section>';
        return h;
    }


    // Language picker: a button in the header opens a dialog with every language in its own name.
    var langModal = null, langReturnFocus = null;
    function setLang(id) {
        if (LANG_IDS.indexOf(id) === -1) return;
        state.lang = id;
        safeSet('etaam_lang', id);
        headLang = null;
        render();
    }
    function closeLangModal() {
        if (!langModal) return;
        document.removeEventListener('keydown', langModal.onKey, true);
        langModal.el.parentNode && langModal.el.parentNode.removeChild(langModal.el);
        document.documentElement.classList.remove('has-modal');
        langModal = null;
        var back = document.getElementById('lang-open') || langReturnFocus;
        if (back && back.focus) { try { back.focus(); } catch (err) {} }
    }
    function openLangModal() {
        if (langModal) return;
        langReturnFocus = document.activeElement;
        var el = document.createElement('div');
        el.className = 'lang-modal';
        var h = '<div class="lang-backdrop" data-close="1"></div>';
        h += '<div class="lang-card" role="dialog" aria-modal="true" aria-labelledby="lang-title">';
        h += '<div class="lang-card-head"><h2 id="lang-title">' + esc(T('اختاري اللغة', 'Choose a language', '选择语言')) + '</h2>';
        h += '<button type="button" class="lang-x" data-close="1" aria-label="' + esc(T('إغلاق', 'Close', '关闭')) + '">×</button></div>';
        h += '<ul class="lang-list">';
        LANGS.forEach(function (l) {
            var on = l.id === state.lang;
            h += '<li><button type="button" class="lang-opt' + (on ? ' is-on' : '') + '" data-pick-lang="' + l.id + '" lang="' + (l.id === 'zh' ? 'zh-Hans' : l.id) + '"' + (on ? ' aria-current="true"' : '') + '>';
            h += '<span class="lang-opt-name">' + esc(l.name) + '</span>' + (on ? '<span class="lang-check" aria-hidden="true">✓</span>' : '') + '</button></li>';
        });
        h += '</ul></div>';
        el.innerHTML = h;
        document.body.appendChild(el);
        document.documentElement.classList.add('has-modal');
        var onKey = function (ev) {
            if (ev.key === 'Escape') { ev.preventDefault(); closeLangModal(); return; }
            if (ev.key === 'Tab') {
                var f = el.querySelectorAll('button');
                if (!f.length) return;
                var first = f[0], last = f[f.length - 1];
                if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
                else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
                else if (!el.contains(document.activeElement)) { ev.preventDefault(); first.focus(); }
            }
        };
        document.addEventListener('keydown', onKey, true);
        langModal = { el: el, onKey: onKey };
        el.addEventListener('click', function (ev) {
            var pick = ev.target.closest('[data-pick-lang]');
            if (pick) {
                var id = pick.getAttribute('data-pick-lang');
                closeLangModal();
                setLang(id);
                return;
            }
            if (ev.target.closest('[data-close]')) closeLangModal();
        });
        var cur = el.querySelector('.lang-opt.is-on') || el.querySelector('.lang-opt');
        if (cur) cur.focus();
    }

    function scrollToId(id, offset) {
        var el = document.getElementById(id);
        if (!el) return;
        var y = el.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - (offset || 70);
        try { window.scrollTo(0, Math.max(0, y)); } catch (err) { el.scrollIntoView(); }
    }

    app.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var card = e.target.closest && e.target.closest('[data-ready]');
        if (!card) return;
        e.preventDefault();
        card.click();
    });

    app.addEventListener('click', function (e) {
        if (e.target.closest('#lang-open')) { openLangModal(); return; }
        var ideaBtn = e.target.closest('[data-idea]');
        if (ideaBtn) {
            state.ideaType = ideaBtn.getAttribute('data-idea');
            state.ideaSub = 'all';
            render();
            return;
        }
        var ideaSubBtn = e.target.closest('[data-idea-sub]');
        if (ideaSubBtn) {
            state.ideaSub = ideaSubBtn.getAttribute('data-idea-sub');
            render();
            return;
        }
        if (e.target.closest('#ideas-toggle')) {
            state.ideasOpen = !state.ideasOpen;
            render();
            if (state.ideasOpen) scrollToId('ideas', 80);
            return;
        }
        if (e.target.closest('[data-ideas-exp]')) {
            e.preventDefault();
            state.ideasOpen = true;
            state.ideaType = 'exp';
            state.ideaSub = 'all';
            render();
            scrollToId('ideas', 80);
            return;
        }
        if (e.target.closest('a[href="#ideas"]')) {
            e.preventDefault();
            if (!state.ideasOpen) { state.ideasOpen = true; render(); }
            scrollToId('ideas', 80);
            return;
        }
        var tabBtn = e.target.closest('[data-tab]');
        if (tabBtn) {
            state.tab = tabBtn.getAttribute('data-tab');
            state.calculated = false;
            try { history.replaceState(null, '', state.tab === 'ready' ? '#ready' : '#calculator'); } catch (err) {}
            render(); return;
        }
        var chip = e.target.closest('[data-preset]');
        if (chip) {
            state.presetId = chip.getAttribute('data-preset');
            if (state.presetId === 'custom' && Object.keys(state.included).length === 0) {
                state.included = { rice: true, chicken: true, oil: true };
            }
            render(); return;
        }
        if (e.target.closest('a.tel')) return;
        var areaBtn = e.target.closest('[data-place-area]');
        if (areaBtn) {
            state.placeArea = areaBtn.getAttribute('data-place-area');
            var ay = window.pageYOffset || 0; render(); window.scrollTo(0, ay); return;
        }
        var kindBtn = e.target.closest('[data-place-kind]');
        if (kindBtn) {
            state.placeKind = kindBtn.getAttribute('data-place-kind');
            var ky = window.pageYOffset || 0; render(); window.scrollTo(0, ky); return;
        }
        var pick = e.target.closest('#seller-pick');
        if (pick) {
            state.readyId = pick.value;
            if (state.calculated) refreshResult();
            return;
        }
        var card = e.target.closest('[data-ready]');
        if (card) {
            state.readyId = card.getAttribute('data-ready');
            var cards = app.querySelectorAll('[data-ready]');
            for (var i = 0; i < cards.length; i++) {
                var on = cards[i].getAttribute('data-ready') === String(state.readyId);
                cards[i].classList.toggle('is-picked', on);
                cards[i].setAttribute('aria-pressed', on ? 'true' : 'false');
            }
            if (state.calculated) refreshResult();
            return;
        }
        if (e.target.closest('#calc-go')) {
            state.calculated = true;
            render();
            var res = document.getElementById('calc-result');
            if (res) {
                var y = res.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - 70;
                try { window.scrollTo(0, Math.max(0, y)); }
                catch (err) { res.scrollIntoView(); }
            }
            return;
        }
        if (e.target.closest('[data-copy]')) {
            var t = summaryTotals();
            var perLabel = t.p.mode === 'bag' ? T('تكلفة الشنطة', 'Cost per bag', '每袋成本') : T('تكلفة الفرد', 'Cost per person', '每人成本');
            var cntLabel = t.p.mode === 'bag' ? T('عدد الشنط', 'Number of bags', '袋数') : T('عدد الأفراد', 'Number of people', '人数');
            var text = T('حاسبة إطعام', 'Meal calculator', '供餐计算器') + ' — ' + DT(t.p.name) + '\n' +
                cntLabel + ': ' + num(t.n) + '\n' +
                perLabel + ': ' + money(t.per) + cur() + '\n' +
                T('الإجمالي', 'Total', '总计') + ': ' + money(t.used) + cur() +
                (t.hasPacks ? '\n' + T('كاش الشراء (عبوات كاملة)', 'cash for full packs', '整包现金') + ': ' + money(t.cash) + cur() : '') +
                '\n(' + T('تقدير بتاريخ {d}', 'Estimate from {d}', '{d} 的估算', { d: dateStr() }) + ')';
            var btn = e.target.closest('[data-copy]');
            var oldHtml = btn.innerHTML;
            var done = function () {
                btn.textContent = T('اتنسخ ✓', 'Copied ✓', '已复制 ✓');
                setTimeout(function () { if (btn.isConnected) btn.innerHTML = oldHtml; }, 1800);
            };
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(done, done);
            } else { done(); }
        }
    });

    app.addEventListener('input', function (e) {
        var t = e.target;
        if (t.id === 'count') {
            state.count = t.value;
            var cn = Math.min(100000, Math.max(1, parseNum(state.count) || 1));
            preset().items.forEach(function (id) {
                var c = compById(id);
                var el = app.querySelector('[data-pick-qty="' + id + '"]');
                if (c && el) el.textContent = qtyFmt((c.per || 0) * cn) + ' ' + DT(c.unit);
            });
            if (state.calculated) updateHomeTotals();
            return;
        }
        if (t.id === 'meals') { state.meals = t.value; if (state.calculated) refreshResult(); return; }
        var priceId = t.getAttribute && t.getAttribute('data-price');
        if (priceId) { state.prices[priceId] = t.value; updateHomeTotals(); }
    });

    app.addEventListener('change', function (e) {
        var t = e.target;
        var toggleId = t.getAttribute && t.getAttribute('data-toggle');
        if (toggleId) {
            state.included[toggleId] = t.checked;
            var pickEl = app.querySelector('[data-pick="' + toggleId + '"]');
            if (pickEl) pickEl.classList.toggle('is-on', !!t.checked);
            if (state.calculated) refreshResult();
        }
    });

    // re-render when the layout breakpoint is crossed (phone rotate / window resize)
    var lastCompact = window.matchMedia && window.matchMedia('(max-width: 979px)').matches;
    var rt;
    window.addEventListener('resize', function () {
        clearTimeout(rt);
        rt = setTimeout(function () {
            var now = window.matchMedia && window.matchMedia('(max-width: 979px)').matches;
            if (now !== lastCompact) { lastCompact = now; render(); }
        }, 200);
    });

    render();
})();
