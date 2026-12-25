/*:
 * @plugindesc 漢字でGO! MV　ゲームオーバーからの広告復活（1ゲームにつき1度）
 *
 * @requiredAssets img/pictures/Party_bg_7
 *
 * @param ReleaseJST
 * @text 公開開始日（日本時間）
 * @type string
 * @default 2027-01-15
 *
 * @help
 * 詳細設定は8項目の Party_bg、広告設定がない環境は7項目の Party_bg_7 を等倍表示します。
 * 添付版の PLiCy_RewardAd / Chikuwa / PictureCallCommon / QuestionImport と
 * セットで使用。ゲームオーバーの #0363 → #0362 → #0361 で処理します。
 * S520 は表示可否、V1765 は視聴結果、V1766～1768 は中断保存の対象。
 * V1769 は詳細設定（0=表示・1=非表示）。復活ボタンはピクチャ94。
 * テストプレイでは配信期間および配信の有無に関係なく視聴完了を模擬します。
 * ヴォイド、クリア、復活済みではテスト中も復活しません。
 * 通常版で付与するのは、PLiCy_RewardAd が完了（1）と判定した場合だけです。
 */
(function() {
    'use strict';
    var R = window.KgoRevive = {};
    var day = PluginManager.parameters('KgoRevive').ReleaseJST || '2027-01-15';
    var release = Date.parse(day + 'T00:00:00+09:00');
    var USED = 1766, SLOT = 1767, REPLACEMENT = 1768, HIDE = 1769;
    var RESULT = 1765, AVAILABLE = 520, v = function(id){return $gameVariables.value(id);};
    function set(id, value) { $gameVariables.setValue(id, value); }
    function sw(id, value) { $gameSwitches.setValue(id, !!value); }
    function test() { return $gameTemp.isPlaytest(); }
    function web() {
        var cap = window.Capacitor;
        if (Utils.isNwjs() || $gameSwitches.value(395) || typeof cordova !== 'undefined') return false;
        if (cap && ((typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) ||
            (typeof cap.getPlatform === 'function' && /^(android|ios)$/.test(cap.getPlatform())))) return false;
        return /^https?:$/.test(location.protocol);
    }
    function published() {
        return web() && Date.now() >= release && !!window.PLiCyAds &&
            typeof PLiCyAds.isAvailable === 'function' && typeof PLiCyAds.showRewarded === 'function' &&
            typeof Game_Interpreter.prototype.plicyAdRewarded === 'function';
    }
    R.enabled = function() {
        return v(15) !== 4 && !v(USED) && (test() || (published() && !v(HIDE)));
    };
    // 使用可否は毎回取り直す。1.2.0 の「PLiCyAd available」と同じ同期API。
    // 広告が使えることと「このゲームで未使用」を両方満たすときだけON。
    var pending = null, abandoned = null;
    R.available = function() {
        var ok = false;
        try {
            if (abandoned && !abandoned._plicyAdWaiting) abandoned = null;
            if (R.enabled() && !abandoned && !$gameSwitches.value(316) &&
                v(297) === 1 && v(7) >= 1 && v(7) <= 16) {
                ok = test() || PLiCyAds.isAvailable() === true;
            }
        } catch (e) { console.warn('[KgoRevive] 広告の確認ができませんでした', e); }
        sw(AVAILABLE, ok);
        return $gameSwitches.value(AVAILABLE);
    };
    function clearInput() { Input.clear(); TouchInput.clear(); }
    function valid(p) {
        return p && p.game === $gameTemp && p.slot === v(7) && p.course === v(15) &&
            R.enabled() && !$gameSwitches.value(316) && $gameSwitches.value(18);
    }
    // 画像未取得なら広告より先に再試行。実広告は公式プラグインの完了通知を待つ。
    R.request = function(it) {
        if (pending) return;
        set(RESULT, 0);
        $gameTemp._kgoDrawError = false;
        if (!R.available()) return;
        pending = {game:$gameTemp, slot:v(7), course:v(15), it:it, until:Date.now()+15000};
        clearInput();
        it.setWaitMode('kgoRevive');
        if (!KgoDraw.ready()) KgoDraw.retry();
    };
    function fail(it, code) {
        set(RESULT, code);
        sw(AVAILABLE, false);
        pending = null;
        it.setWaitMode('');
        clearInput();
        return false;
    }
    var oldWait = Game_Interpreter.prototype.updateWaitMode;
    Game_Interpreter.prototype.updateWaitMode = function() {
        if (this._waitMode !== 'kgoRevive') return oldWait.apply(this, arguments);
        var p = pending;
        if (!valid(p) || p.it !== this) return fail(this, -2);
        if (!p.started) {
            if (!KgoDraw.ready()) {
                if (Input.isTriggered('escape') || TouchInput.isCancelled()) return fail(this, -1);
                if (KgoDraw.loading() && Date.now() < p.until) return true;
                $gameTemp._kgoDrawError = true;
                SoundManager.playBuzzer();
                return fail(this, -2);
            }
            if (!R.available()) return fail(this, -2);
            p.started = true;
            if (test()) {
                set(RESULT, 1);
            } else {
                p.ad = new Game_Interpreter();
                p.until = Date.now()+180000;
                try { p.ad.plicyAdRewarded(0, RESULT); }
                catch(e) { return fail(this, -2); }
            }
        }
        if (p.ad && p.ad._plicyAdWaiting) {
            if (Date.now() < p.until) return true;
            // 遅れて届く結果が次の視聴に混ざらないよう保留中の再実行を禁止。
            abandoned = p.ad;
            return fail(this, -2);
        }
        p.done = v(RESULT) === 1;
        this.setWaitMode('');
        clearInput();
        return false;
    };
    R.commit = function() {
        var p = pending;
        pending = null;
        if (!valid(p) || !p.done || v(RESULT) !== 1 || !KgoDraw.ready()) return false;
        set(USED,1);
        sw(AVAILABLE,false);
        return true;
    };
    R.notice = function() {
        if ($gameTemp._kgoDrawError) return '復活用の別の問題を用意できませんでした。広告は再生していません。';
        if (v(RESULT) === -3) return '広告の視聴回数が上限に達しています。';
        if (v(RESULT) === 3) return '広告の視聴完了を確認できませんでした。';
        return '現在、広告を利用できません。時間をおいてお試しください。';
    };

    // CE7 が記録する本問1枠。解答・別解・ファイル名・送り仮名・解説を一体で保持。
    function fields(n) {
        return [20+n,75+n,91+n,110+n,240+n,256+n,360+n,589+n,610+n,631+n,
                35+2*n,36+2*n,960+n,993+2*n,994+2*n,1720+n];
    }
    function updateSave(fn) {
        // Chikuwa.set は数値専用。問題ID・文字列・別解を一度の書き込みで更新する。
        var store = $gameVariables._chikuwa;
        var data = store.load();
        fn(data);
        store.save(JSON.stringify(data));
    }
    R.save = function() {
        var n = v(7);
        sw(200+n,false);
        set(SLOT,n);
        var row = fields(n).map(v);
        var record = {course:v(15), length:v(1102), slot:n, row:row};
        $gameTemp._kgoSavedRow = record;
        try {
            updateSave(function(data) {
                [USED,SLOT,REPLACEMENT,297,1133,1159,110+n,360+n].forEach(function(id){data[id]=v(id);});
                data.kgoReviveRow = record;
            });
        } catch(e) {
            console.error('[KgoRevive] 復活した問題の中断保存に失敗しました', e);
        }
    };
    R.load = function() {
        var data = $gameVariables._chikuwa.load();
        set(HIDE, data[HIDE] === 1 ? 1 : 0);
        var resume = v(1133) > 0 && data[USED] === 1;
        [USED,SLOT,REPLACEMENT].forEach(function(id){ set(id,resume ? data[id] || 0 : 0); });
        var record = resume && data.kgoReviveRow;
        // CE71で別の問題IDが保存された場合は、そのいれかえを優先。
        // CE66 / 特殊コースの再抽選で一時的に変わるゲーム変数とは比較しない。
        $gameTemp._kgoSavedRow = record && Array.isArray(record.row) &&
            data[110 + record.slot] === record.row[3] ? record : null;
        R.restore();
    };
    R.restore = function() {
        var r = $gameTemp._kgoSavedRow, n = v(SLOT);
        if (!r || !v(USED) || r.course !== v(15) || r.length !== v(1102) ||
            n !== r.slot || n < 1 || n > 16 || !Array.isArray(r.row) || r.row.length !== 16) return;
        fields(n).forEach(function(id,i){set(id,r.row[i]);});
        sw(200+n,false);
        if (n === v(1133) && !v(1159)) $gameTemp._kgoReviveSlot = n;
    };
    function resetTransient() {
        pending = null;
        $gameTemp._kgoSavedRow = null;
        $gameTemp._kgoReviveSlot = 0;
        $gameTemp._kgoDefeat = null;
        $gameTemp._kgoHistory = null;
        sw(AVAILABLE,false);
        set(RESULT,0);
        set(USED,0); set(SLOT,0); set(REPLACEMENT,0);
    }
    R.clear = function() {
        $gameTemp._kgoUsedAtResult = !!v(USED);
        resetTransient();
        updateSave(function(data) {
            delete data.kgoReviveRow;
            data[USED] = data[SLOT] = data[REPLACEMENT] = 0;
        });
    };
    R.start = function(it) {
        $gameTemp._kgoUsedAtResult = false;
        if (!v(1133)) resetTransient();
        else R.load();
        KgoDraw.reset(it);
    };
    R.perfect = function() {
        return v(297) === v(298) && !v(USED) && !$gameTemp._kgoUsedAtResult;
    };
    // CE180 は履歴を直接装飾する。ページを何度めくっても生データは1回だけ退避。
    R.backupHistory = function() {
        if (!$gameTemp._kgoDefeat || $gameTemp._kgoHistory) return;
        var snapshot = $gameTemp._kgoHistory = {};
        [21,76,92,664,684,690,1071,721,728,735,742].forEach(function(first) {
            for (var i=0; i<(first<=92 ? 16 : 3); ++i) snapshot[first+i] = v(first+i);
        });
    };
    R.revertHistory = function() {
        var snapshot = $gameTemp._kgoHistory;
        if (!snapshot) return;
        Object.keys(snapshot).forEach(function(id){set(Number(id),snapshot[id]);});
        for (var i=201; i<=223; ++i) sw(i,false);
        sw(226,false);
        $gameTemp._kgoHistory = null;
    };

    // 詳細設定。8行版の画像に合わせてボタン・カーソルの中心だけを変更。
    var optionY = [452,453,454,455,456,1408,1476,1770];
    R.options = function() {
        $gameTemp._kgoOption = test() || published();
        if (!$gameTemp._kgoOption) {
            if (v(415) === 8) set(415,1);
            return;
        }
        set(HIDE,$gameVariables.chikuwa(HIDE) === 1 ? 1 : 0);
        optionY.forEach(function(id,i){set(id,128+56*i);});
        sw(516,false);
    };
    R.optionShown = function() { return !!$gameTemp._kgoOption; };
    R.toggle = function() {
        set(HIDE,v(HIDE) ? 0 : 1);
        $gameScreen.showPicture(28,v(HIDE) ? 'Party_Ob' : 'Party_Oa',1,v(451),v(1770),100,100,255,0);
    };
    R.step = function(delta) {
        if (!R.optionShown()) return false;
        var from=v(415);
        if (from !== 8 && !(delta<0 && from===1) && !(delta>0 && from===7)) return false;
        var to=(from+delta+7)%8+1;
        set(415,to);
        $gameScreen.movePicture(61,1,v(451),v(optionY[to-1]),100,100,255,0,1);
        return true;
    };
    // CE294 のピクチャ20のみ、広告設定がない場合は従来の7行版を使用。
    // 拡大率・表示位置・開閉演出はコモンイベントの指定をそのまま使う。
    var showPicture = Game_Screen.prototype.showPicture;
    Game_Screen.prototype.showPicture = function(pictureId, name) {
        if (pictureId === 20 && name === 'Party_bg' && !R.optionShown()) {
            arguments[1] = 'Party_bg_7';
        }
        return showPicture.apply(this, arguments);
    };
})();

// 復活用の別問。予備画像は表示可能になるまで MV の全体待機キューへ入れない。
var KgoDraw = (function() {
    'use strict';
    const v = id => $gameVariables.value(id);
    const set = (id,value) => $gameVariables.setValue(id,value);
    const count = () => [2,3,5][v(1102)];
    const last = () => 3 * count() + 1;
    const stage = n => Math.min(4, Math.ceil(n / count()));
    const math = () => v(15) === 901 || v(15) === 904;
    const edit = () => v(15) >= 10000;
    const extra = () => v(15) >= 900;
    const fields = [9,10,11,6,13,16,8,14,169,18,19,20,992,1057,1058,1669];
    const emptyAnswer = '000000000000000000000';
    const reservation = 'KgoRevive/question';
    let slots = {}, required = [], errorShown = false;

    // CE47, 59〜61, 191。入れ替え・残機問題を含めて同じ問題集を使う。
    function source(s) {
        const m = v(15), plus = v(757);
        if (m === 101) return 'LvCa004';
        if (m === 902) return 'LvEnglish';
        if (m === 903) return 'LvGenso';
        if (extra()) return '';
        const level = m < 100 ? m+s : m >= 500 ? m-500 : plus >= 10 ? plus-10 : plus+s;
        return 'Lv0' + level + (m === 113 || m === 114 ? '_Ca0' + (m-100) : '');
    }
    function limit(s) {
        const name = source(s);
        if (/^Lv0[1-8]$/.test(name)) return v([0,201,202,203,204,205,206,209,199][Number(name.slice(2))]);
        return 0;
    }
    function tag(s) {
        const m = v(15);
        if (m < 100) {
            if (v(1090) || (!m && s === 1)) return 0;
            return m < 2 && s === 4 ? 2 : 1;
        }
        if (m === 102 || m === 103) return v(757) < 2 && s === 4 ? 2 : 1;
        return m >= 104 && m <= 112 ? m : 0;
    }
    function clear() {
        slots = {};
        ImageManager.releaseReservation(reservation);
    }
    function reset(interpreter) {
        clear();
        required = [];
        errorShown = false;
        const files = DataManager.kgoQuestionFiles;
        if (!files || !interpreter) return;
        [1,2,3,4].forEach(s => {
            const file = files[source(s)];
            if (file && file.state !== 'ready' && required.indexOf(file) < 0) required.push(file);
        });
        if (required.length) interpreter.setWaitMode('kgoCourseFiles');
    }
    // CE47 の通常抽選にも未取得の問題データを渡さない。
    const oldWait = Game_Interpreter.prototype.updateWaitMode;
    Game_Interpreter.prototype.updateWaitMode = function() {
        if (this._waitMode !== 'kgoCourseFiles') return oldWait.call(this);
        if (required.every(file => file.state === 'ready')) {
            this._waitMode = '';
            return false;
        }
        const failed = required.filter(file => file.state === 'error');
        if (!failed.length) return true;
        if (!errorShown) {
            const suffix = typeof cordova !== 'undefined' ? 'sp' : Utils.isNwjs() ? 'D' : 'W';
            $gameScreen.showPicture(100, 'Tips_Error_' + suffix, 1,640,360,100,100,255,0);
            this.pluginCommand('D_TEXT', ['決定・タップで再読込　キャンセルでタイトルへ', '26']);
            $gameScreen.showPicture(101, '', 1,640,630,100,100,255,0);
            errorShown = true;
        } else if (Input.isTriggered('escape') || TouchInput.isCancelled()) {
            SceneManager.goto(Scene_Title);
        } else if (Input.isTriggered('ok') || TouchInput.isTriggered()) {
            $gameScreen.erasePicture(100);
            $gameScreen.erasePicture(101);
            errorShown = false;
            failed.forEach(file => file.read());
        }
        return true;
    };

    // CE240 の「ふういん」と ID 指定時の検閲対象を維持する。
    const seals = {1:1321,3:1322,2:1323,4:1324,5:1325,8:1326,7:1331,6:1332,
        10:1333,11:1334,12:1335,13:1336,14:1337,15:1338,18:1317};
    const category = {'生':1,'動':1,'地':2,'建':2,'植':3,'草':3,'木':3,'人':4,'名':4,
        '古':6,'芸':6,'単':7,'則':10,'チ':11,'チュ':11,'元':12};
    function originalData() {
        if (edit()) return window._CustomStageQuestion || {};
        return extra() ? DataManager.loadCustomExData() : DataManager.loadCustomData();
    }
    function matches(s,key,q) {
        const prefix = source(s) + '_';
        if (!q || !q[8] || !String(q[9] == null ? '' : q[9]).trim()) return false;
        if (extra()) {
            if (!edit() && key.indexOf(prefix) !== 0) return false;
            const level = edit() ? s : v(1117) >= 10 ? v(1117)-10 : s + (v(15) === 902 && v(1117) === 1 ? 1 : 0);
            return !level || Number(q.Level) === level;
        }
        if (key.indexOf(prefix) !== 0 || !/^\d{4}$/.test(key.slice(prefix.length))) return false;
        const max = limit(s);
        if (max && Number(key.slice(-4)) > max) return false;
        const filter = tag(s);
        if (filter && String(q[1087]).split(/[,，]/).indexOf(String(filter)) < 0) return false;
        if (!v(17) && seals[q[13]] && v(seals[q[13]]) === 1) return false;
        if (v(15) === 507 && v(1401) && Array.isArray(v(1410)) && v(1410).indexOf(Number(key.slice(-4))) >= 0) return false;
        return true;
    }
    function question(key,q) {
        const id = Number(key.match(/\d+$/)[0]);
        const row = {6:id, 10:emptyAnswer, 11:emptyAnswer, 19:'　', 20:'　', 992:'　', 1057:'　', 1058:'　',1669:[]};
        fields.forEach(i => {
            if (q[i] == null || i === 6) return;
            const n = parseInt(q[i],10);
            row[i] = isNaN(n) || q[i] === emptyAnswer ? q[i] : n;
        });
        if (extra()) row[13] = category[q[13]] || row[13] || 0;
        if (!row[20]) row[20] = '　';
        return {id:id, row:row};
    }
    function occupied(allowReserve) {
        const seen = new Set(), answers = new Set();
        function used(pic,ans) { seen.add(v(pic)); answers.add(String(v(ans))); }
        for (let n=1; n<=last(); ++n) used(360+n,20+n);
        for (let i=0; i<4; ++i) {
            used(561+i,541+i);
            used(726+i*7,721+i*7);
            used([669,689,695,1076][i],[664,684,690,1071][i]);
        }
        if (!allowReserve) for (let i=0; i<12; ++i) used(807+12*i,801+12*i);
        return {seen,answers};
    }
    // CE190と同様、動物・植物の出題上限とメインの地名・人名の制限を考慮。
    // 抽選時点ではどの設問で復活するか未確定なので、本問全体と照合する。
    function excludedGenres(s) {
        const blocked = new Set();
        if (extra() || v(17) || $gameSwitches.value(423)) return blocked;
        for (let n=1; n<=last(); ++n) {
            const genre = Number(v(240+n));
            if (stage(n)===s && !v(459) && !v(993) && (genre===1 || genre===3)) blocked.add(genre);
            if (v(15)<10 && (genre===2 || genre===4)) blocked.add(genre);
        }
        if (v(15)<10 && s===4) { blocked.add(2); blocked.add(4); }
        return blocked;
    }
    function choose(s,avoid,allowReserve) {
        const data = originalData(), {seen,answers} = occupied(allowReserve);
        const blocked = excludedGenres(s);
        const valid = [], sameReading = [];
        Object.keys(data).forEach(key => {
            const q = data[key];
            if (!/\d+$/.test(key) || !matches(s,key,q) || seen.has(q[8]) || avoid.has(q[8]) ||
                blocked.has(Number(q[13]))) return;
            (answers.has(String(q[9])) ? sameReading : valid).push(key);
        });
        let pool = valid.length ? valid : sameReading;
        if (!pool.length) return allowReserve ? null : choose(s,avoid,true);
        if (!extra() && (v(15) < 4 || v(15) >= 500) && Math.random()*100 < v(460)) {
            const lv = Number(source(s).slice(2));
            const max = limit(s);
            const min = max - Math.max(40,v(480+lv));
            const latest = pool.filter(key => Number(key.slice(-4)) >= min && Number(key.slice(-4)) <= max);
            if (latest.length) pool = latest;
        }
        const key = pool[Math.floor(Math.random()*pool.length)];
        return question(key,data[key]);
    }

    // 算数は同一問題番号の難易度を使い、元の乱数系列とゲーム変数を変更しない。
    function mathQuestion(n,seed) {
        const random = Math.random;
        const ids = fields.concat([7,290,380,774,1177,1265]);
        const old = ids.map(v);
        try {
            set(7,n); set(290,stage(n)); set(380,0); set(774,0); set(1177,seed);
            set(19,'　'); set(20,'　'); set(1669,[]);
            DataManager.kgoMakeMath(stage(n));
            const row = {};
            fields.forEach(i => { row[i] = v(i); });
            return {id:seed,row:row};
        } finally {
            Math.random = random;
            ids.forEach((id,i) => set(id,old[i]));
        }
    }

    // Bitmap.request のローダーをこの画像だけに限定。失敗時に全体の処理を中断しない。
    function load(slot,q,next) {
        if (!q) { slot.state='error'; return; }
        slot.question = q;
        slot.bitmap = null;
        const name = q.row[8];
        if (String(name).startsWith('[')) { slot.state='ready'; return; }
        const path = 'img/pictures/' + encodeURIComponent(name) + '.png';
        const key = ImageManager._generateCacheKey(path,0);
        let timer, done = false;
        function finish(ok) {
            if (done) return;
            done = true;
            clearTimeout(timer);
            if (slots[slot.key] !== slot) return;
            if (!ok) { next(); return; }
            slot.state = 'ready';
        }
        try {
            const cached = ImageManager._imageCache.get(key);
            const b = cached && cached.isReady() ? cached : Bitmap.request(decodeURIComponent(path));
            slot.bitmap = b;
            slot.cacheKey = key;
            if (b !== cached) {
                b.smooth = true;
                b._loader = () => finish(false);
                timer = setTimeout(() => finish(false), 7500);
            }
            b.addLoadListener(() => finish(b.isReady() && b.width>0 && b.height>0));
            if (b !== cached) b.decode();
        } catch (err) { finish(false); }
    }
    function fill(n) {
        const s = stage(n), key = math() ? n : s;
        const slot = slots[key] = {key:key,state:'loading'};
        const avoid = new Set();
        let attempt = 0;
        function tryNext() {
            if (attempt >= 2) { slot.state='error'; return; }
            ++attempt;
            try {
                let q;
                if (math()) {
                    const seen = occupied(false).seen;
                    for (let i=1; i<=5; ++i) {
                        q = mathQuestion(n, Number(v(1177))+i*100000000);
                        if (!seen.has(q.row[8])) break;
                        q = null;
                    }
                } else {
                    q = choose(s,avoid,false);
                    if (q) avoid.add(q.row[8]);
                }
                load(slot,q,tryNext);
            } catch (error) {
                slot.state='error';
                console.warn('復活用問題の準備に失敗しました',error);
            }
        }
        tryNext();
    }
    function prepare() {
        if (extra() && !$gameSwitches.value(184)) return; // CE695 経由の CE72 で非同期生成完了
        if (v(1766)) return;
        if (!KgoRevive.enabled()) return;
        const first = Math.max(1,v(1133));
        for (let n=first; n<=last(); ++n) {
            if (math() || !slots[stage(n)]) fill(n);
        }
    }
    function current() { return slots[math() ? v(7) : stage(v(7))]; }
    function ready() {
        const n = v(7), slot = current();
        return !!(n >= 1 && n <= last() && slot && slot.state === 'ready' &&
            slot.question.row[8] !== v(360+n) && (!slot.bitmap ||
            (slot.bitmap.isReady() && slot.bitmap.width && slot.bitmap.height)));
    }
    function loading() { const slot = current(); return !!(slot && slot.state === 'loading'); }
    function retry() {
        if (!ready() && !loading() && v(7)>=1 && v(7)<=last()) fill(v(7));
        return ready();
    }
    function apply() {
        if (!ready()) return false;
        const slot = current(), q = slot.question;
        if (slot.bitmap) {
            // MV の reserve は既にある未完了・失敗エントリを置き換えない。
            const cache = ImageManager._imageCache, old = cache.get(slot.cacheKey);
            if (old && !old.isReady()) cache.add(slot.cacheKey,slot.bitmap);
            cache.reserve(slot.cacheKey,slot.bitmap,reservation);
        }
        fields.forEach(id => set(id,q.row[id] == null ? 0 : q.row[id]));
        set(380,0); set(774,0);
        $gameSwitches.setValue(140,false);
        $gameSwitches.setValue(188,false);
        set(1767,v(7)); set(1768,q.id);
        slots = {};
        return true;
    }
    return {reset,clear,prepare,ready,loading,retry,apply};
})();
