//=============================================================================
// AdTimer.js  v1.0.0  |  RPGツクールMV
//=============================================================================
/*:
 * @plugindesc v1.0.0 リワード広告の視聴完了時刻を名前ごとに保存し、効果中かを変数に返します。
 *
 * @param StorageId
 * @text 作品ごとの保存名
 * @desc 空欄ならデータベースのゲームタイトルを使用。同じサイトで同名の作品を公開する場合は別の名前を指定してください。
 * @type string
 * @default
 *
 * @help
 * ■ 導入
 * js/plugins/AdTimer.js として保存し、プラグイン管理で
 * PLiCy_RewardAd の下に配置してください。連携対象は v1.2.0 です。
 * 広告の表示、選択肢、リトライ先への移動はイベントで設定します。
 *
 * ■ MVプラグインコマンド
 *   PLiCyAd rewarded 1765
 *   AdTimer memorize A
 * 上記を同じイベント内に続けて置きます。固定フレームのウェイトは不要です。
 * 視聴結果が 1 の場合だけ、広告の待機が解除された時刻を A に記録します。
 * 途中終了、表示失敗、上限到達、通信失敗では以前の記録も変えません。
 * v1.2.0 では通信失敗時に 3 が返る場合があります。成功は「1 と等しい」で判定します。
 * 1回の視聴結果を使えるのは1回です。視聴結果の変数は専用にし、
 * 並列イベントで同時に広告を要求する場合は別の変数を使ってください。
 * 広告をコモンイベントに置く場合、memorize もその中に置いてください。
 *
 *   AdTimer check A 24h 1764
 *   AdTimer check B 10s 1764
 *   AdTimer check A 30m 1764
 *   AdTimer check A 1h30m10s 1764
 * 指定した変数に「効果中なら 1、未記録または時間切れなら 0」を入れます。
 * 判定はコマンド実行時のみ。時間ちょうどで 0 になります。
 * h=時間、m=分、s=秒。整数と単位をこの順で空白なしで指定します。
 * 名前は空白を含まない文字列です。A と a は別の名前です。
 * check は記録を消さないため、同じ名前を異なる期間で判定できます。
 *
 * ■ リトライ時の設定例（変数1764・1765、スイッチ100を使用）
 * 条件分岐の「スクリプト」に AdTimer.isEnabled() と入力します。
 *   条件を満たさないとき → アプリ版などの通常処理へ
 *   条件を満たすとき → AdTimer check A 24h 1764
 *     変数1764 が 1 → 広告を出さずにリトライ
 *     変数1764 が 0 → PLiCyAd available 100
 *       スイッチ100 が OFF → 前の画面へ
 *       スイッチ100 が ON → 選択肢「広告を見てリトライしますか？」
 *         はい → PLiCyAd rewarded 1765
 *                AdTimer memorize A
 *                変数1765 が 1 のときだけリトライ。それ以外は前の画面へ
 *         いいえ・キャンセル → 前の画面へ
 * 使用する変数とスイッチはデータベースで確保した空き番号に変更できます。
 *
 * ■ 実行環境と保存
 * NW.js、Cordova、Capacitorのネイティブアプリでは何もせず、
 * 判定変数も変更しません。スマホの通常ブラウザは対象です。
 * PLiCy_RewardAd を導入せず単独で使う場合、memorize は実行時刻を
 * 記録します。その場合は視聴成功時のみ呼び出す分岐を用意してください。
 * 時刻は端末時計を使い、同じブラウザ・配信元・保存名でセーブ間共通です。
 * ストレージが使えないときはページを閉じるか再読み込みするまで保持します。
 * サイトデータの削除や端末時計の変更で判定結果が変わります。
 */

(function() {
    'use strict';

    function isEnabled() {
        if (Utils.isNwjs() || typeof cordova !== 'undefined') return false;
        var cap = window.Capacitor;
        return !(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
    }

    window.AdTimer = window.AdTimer || {};
    window.AdTimer.isEnabled = isEnabled;
    if (!isEnabled()) return;

    var params = PluginManager.parameters('AdTimer') || {};
    var storageId = String(params.StorageId || '').trim();
    var memory = Object.create(null);
    var warned = false;

    function storageKey(name) {
        var game = storageId || ($dataSystem && $dataSystem.gameTitle) || window.location.pathname;
        return 'AdTimer:v1:' + JSON.stringify([game, name]);
    }

    function storageWarning() {
        if (!warned) {
            warned = true;
            console.warn('[AdTimer] ブラウザ保存が利用できないため、ページ内の記録を使用します。');
        }
    }

    function saveTime(name, time) {
        var key = storageKey(name);
        try {
            window.localStorage.setItem(key, String(time));
            delete memory[key];
        } catch (err) {
            memory[key] = time;
            storageWarning();
        }
    }

    function loadTime(name) {
        var key = storageKey(name);
        // 容量超過などで書き込みだけが失敗した場合、古い保存値に戻さない。
        if (memory[key] !== undefined) return memory[key];
        try {
            var raw = window.localStorage.getItem(key);
            if (raw !== null && /^\d+$/.test(raw) && Number(raw) <= 8640000000000000) return Number(raw);
        } catch (err) {
            storageWarning();
        }
        return null;
    }

    function parseDuration(text) {
        var m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i.exec(text);
        if (!text || !m) return null;
        var ms = ((Number(m[1] || 0) * 60 + Number(m[2] || 0)) * 60 + Number(m[3] || 0)) * 1000;
        return ms <= 9007199254740991 ? ms : null;
    }

    function check(name, duration, variableId) {
        var id = Number(variableId);
        if (!/^\d+$/.test(variableId) || id <= 0 || id >= $dataSystem.variables.length) {
            console.warn('[AdTimer] 判定先の変数番号を確認してください。', variableId);
            return;
        }
        var ms = parseDuration(duration);
        if (ms === null) {
            console.warn('[AdTimer] 時間は 24h、30m、1h30m10s などで指定してください。', duration);
            $gameVariables.setValue(id, 0);
            return;
        }
        var time = loadTime(name);
        var elapsed = Date.now() - time;
        $gameVariables.setValue(id, time !== null && elapsed >= 0 && elapsed < ms ? 1 : 0);
    }

    // PLiCyの待機をそのまま使う。視聴結果の受け渡しはインタープリターごとに分け、
    // セーブデータや次のイベントに持ち越さない。
    var rewards = new WeakMap();
    var proto = Game_Interpreter.prototype;
    var originalClear = proto.clear;
    proto.clear = function() {
        rewards.delete(this);
        return originalClear.apply(this, arguments);
    };

    function acceptReward(interpreter, reward) {
        var ok = reward.variableId > 0
            ? $gameVariables.value(reward.variableId) === 1
            : reward.switchId > 0 && $gameSwitches.value(reward.switchId) === true;
        if (!ok || !isEnabled()) {
            rewards.delete(interpreter);
            return;
        }
        reward.time = Date.now();
        if (reward.name !== undefined) {
            saveTime(reward.name, reward.time);
            rewards.delete(interpreter);
        }
    }

    var originalWait = proto.updateWaitMode;
    proto.updateWaitMode = function() {
        if (this._waitMode === 'plicyAd' && this._plicyAdWaiting === false) {
            var reward = rewards.get(this);
            if (reward && reward.time === undefined) acceptReward(this, reward);
        }
        return originalWait.apply(this, arguments);
    };

    function memorize(interpreter, name) {
        var reward = rewards.get(interpreter);
        if (!reward) {
            if (typeof interpreter.plicyAdRewarded !== 'function') saveTime(name, Date.now());
            return;
        }
        if (reward.time !== undefined) {
            saveTime(name, reward.time);
            rewards.delete(interpreter);
        } else if (interpreter._waitMode === 'plicyAd' && reward.name === undefined) {
            // スクリプトから広告と記録を同じフレームに指示した場合。
            reward.name = name;
        }
    }

    var originalCommand = proto.pluginCommand;
    proto.pluginCommand = function(command, args) {
        if (command === 'PLiCyAd' && isEnabled()) {
            rewards.delete(this);
            if (String(args[0]).toLowerCase() === 'rewarded') {
                rewards.set(this, { variableId: Number(args[1]), switchId: Number(args[2]) });
            }
        }
        var result = originalCommand.apply(this, arguments);
        if (String(command).toLowerCase() !== 'adtimer' || !isEnabled()) return result;
        var parts = args.filter(function(arg) { return arg !== ''; });
        var action = String(parts[0]).toLowerCase();
        if (action === 'memorize' && parts.length === 2) {
            memorize(this, parts[1]);
        } else if (action === 'check' && parts.length === 4) {
            check(parts[1], parts[2], parts[3]);
        } else {
            console.warn('[AdTimer] 書式を確認してください。', command, args.join(' '));
        }
        return result;
    };
})();
