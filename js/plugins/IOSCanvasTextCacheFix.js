/*:
 * @plugindesc [MV] iOS Canvas文字描画の短文キャッシュ回避 v1.0.0
 * @author OpenAI
 *
 * @help
 * js_2.zip / WindowActive.js の文字キャッシュ回避処理をMVへ移植。
 * WebKit 324693: 独自フォントを使用した短文のfillText/strokeTextで、
 * GPUプロセスにフォントデータが保持され続ける問題を回避します。
 * https://bugs.webkit.org/show_bug.cgi?id=324693
 *
 * iOS/iPadOSだけで有効。WKWebViewのUAは実OS版を返さない場合があるため、
 * OSの版数では絞り込みません。PC/NW.js/Androidでは何も変更しません。
 * SA_CoreSpeedImprovementの直後、文字を描く他のプラグインより上へ配置。
 *
 * 描画直前の短い文字列だけにU+200Bを補い、129 UTF-16単位にします。
 * measureText、ゲーム変数、解答、入力値、保存データには追加しません。
 * Bitmap、入力欄、PIXI内部の文字描画に共通で適用します。
 * 色、縁取り、座標、maxWidth、clip、透明度の処理は元のCanvasに任せます。
 *
 * 明示的なCanvas letterSpacingが0以外の場合は、見た目を維持するため
 * その呼び出しを変更しません（本作の既存コードはこの指定を使いません）。
 * オブジェクト/Symbolの文字変換や引数不足の扱いも元のCanvasに任せます。
 * Canvas/WebGLの生成・画像/動画・音声・更新処理は変更しません。
 */
(function () {
    'use strict';

    function isIosRuntime() {
        if (window.Utils && typeof window.Utils.isNwjs === 'function' && window.Utils.isNwjs()) {
            return false;
        }
        // ネイティブのOS情報を優先。web/不明の場合は端末情報で判定します。
        try {
            var cap = window.Capacitor;
            if (cap && typeof cap.getPlatform === 'function') {
                var platform = cap.getPlatform();
                if (platform === 'ios' || platform === 'android') return platform === 'ios';
            }
        } catch (e) { /* 端末情報へ */ }
        try {
            var cordova = window.cordova;
            if (cordova && /^(ios|android)$/i.test(String(cordova.platformId || ''))) {
                return String(cordova.platformId).toLowerCase() === 'ios';
            }
        } catch (e) { /* 端末情報へ */ }

        var nav = window.navigator || {};
        var ua = String(nav.userAgent || '');
        if (/iPhone|iPad|iPod/i.test(ua)) return true;
        // iPadOSのデスクトップ表示ではMacと同じUAになる場合があります。
        return (nav.platform === 'MacIntel' || /Macintosh/i.test(ua)) &&
            Number(nav.maxTouchPoints || 0) > 1;
    }

    if (!isIosRuntime()) return;

    var cacheLimit = 128;
    var padding = new Array(cacheLimit + 2).join('\u200b');
    var marker = '__kanjiGoIosTextCacheFix';
    var patched = [];

    function wrapTextMethod(original) {
        return function () {
            // 引数不足と特殊なWebIDL文字変換は元メソッドへそのまま渡します。
            if (arguments.length >= 3) {
                var value = arguments[0];
                var type = typeof value;
                var safePrimitive = value === null ||
                    (type !== 'object' && type !== 'function' && type !== 'symbol');
                if (safePrimitive) {
                    // MVではスコア等が数値のままCanvasへ渡る場合もあります。
                    var text = type === 'string' ? value : String(value);
                    if (text.length > 0 && text.length <= cacheLimit) {
                        var letterSpacing = parseFloat(this.letterSpacing || '0') || 0;
                        if (letterSpacing === 0) {
                            var args = Array.prototype.slice.call(arguments);
                            args[0] = text + padding.slice(text.length);
                            return original.apply(this, args);
                        }
                    }
                }
            }
            return original.apply(this, arguments);
        };
    }

    var types = [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D];
    for (var i = 0; i < types.length; i++) {
        var proto = types[i] && types[i].prototype;
        if (!proto || patched.indexOf(proto) >= 0 ||
            Object.prototype.hasOwnProperty.call(proto, marker) ||
            Object.prototype.hasOwnProperty.call(proto, '__gogoTextCacheBypass')) continue;
        patched.push(proto);
        var installed = false;
        var methods = ['fillText', 'strokeText'];
        for (var j = 0; j < methods.length; j++) {
            var name = methods[j];
            if (typeof proto[name] !== 'function') continue;
            proto[name] = wrapTextMethod(proto[name]);
            installed = true;
        }
        if (installed) {
            Object.defineProperty(proto, marker, { value: '1.0.0', configurable: true });
        }
    }
})();
