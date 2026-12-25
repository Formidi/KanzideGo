/*:
 * @plugindesc 漢字でGO! MV　横長の問題と対応する炎の表示倍率を補正
 *
 * @param WidthRule
 * @text 補正対象の画像幅
 * @type select
 * @option 1344pxを超える画像
 * @value over1344
 * @option 2016pxの画像のみ
 * @value only2016
 * @default over1344
 * @desc 問題のPNGの元幅で対象を判定します。通常幅は従来の倍率です。
 *
 * @param Scale8
 * @text 8文字の倍率上限
 * @type number
 * @decimals 3
 * @min 0.001
 * @max 1.000
 * @default 0.900
 *
 * @param Scale9
 * @text 9文字の倍率上限
 * @type number
 * @decimals 3
 * @min 0.001
 * @max 1.000
 * @default 0.830
 *
 * @param Scale10
 * @text 10文字の倍率上限
 * @type number
 * @decimals 3
 * @min 0.001
 * @max 0.666
 * @default 0.666
 *
 * @help
 * 対応版のコモンイベント、マップ003、111_InputFormと一緒に使用します。
 * KgoWide.showQuestion と KgoWide.showFlame の引数は
 * $gameScreen.showPicture と同じです。移動は従来の movePicture のままです。
 * 問題は各ピクチャの画像名、炎は表示時点の変数8の問題名で判定します。
 * 数式やエディットの動的テキスト、解説文、他のUIには適用しません。
 * コモン0002の7文字以上の倍率を基準にし、変数には小数を代入しません。
 * 8～10文字は問題データの項目18（短縮前）から判定し、透明な余白を
 * 除く文字・縁取りが枠に収まるよう、倍率上限から必要な分だけ縮めます。
 * 画素を参照できない環境では小字160px、大字210pxを目安に計算します。
 * 幅の条件に該当し、文字数が不明な画像は従来の0.666倍です。
 * 炎の配列は両端がともに1の間だけ、左右から1個ずつ取り除きます。
 * 111122111 → 1112211 → 11221 → 122
 * 111211 → 1121 → 12
 * 対応するFl画像がない8～10文字の並びは、既存素材の位置を補正します。
 *
 * CE0330・0672 の KgoWide.moveChecker(移動量, 操作音名) では
 * 変数681の範囲外に進むときだけ Cancel を鳴らします。
 * EV002 の初回ID確定では KgoWide.moveChecker(0) を実行します。
 * 問題チェッカーは CE0092 の後で KgoWide.showChecker(炎のピクチャ番号)
 * を呼びます。CE0332 は 130、マップ003 EV002 と CE0672 は 90。
 * 直後の番号に問題本体を表示します。変数1605が40のときの通常幅は
 * 問題40％・炎64％、Lv04_1527は既定で問題33.2％・炎53.12％です。
 */
var KgoWide = (function() {
    'use strict';
    var params = PluginManager.parameters('KgoWideQuestion');
    var rule = params.WidthRule || 'over1344';
    function limit(key, fallback, max) {
        var n = Number(params[key]);
        return n > 0 && isFinite(n) ? Math.min(n, max) : fallback;
    }
    var caps = {
        8: limit('Scale8', 0.900, 1),
        9: limit('Scale9', 0.830, 1),
        10: limit('Scale10', 0.666, 0.666)
    };

    // 幅しか渡さない旧呼び出し用。通常の表示処理では bitmapFactor を使用。
    function factor(width) {
        var match = rule === 'only2016' ? width === 2016 : width > 1344;
        return match ? 0.666 : 1;
    }

    // 変数18はCE0021/0092で短縮済み。履歴の各行も含め、必ずその画像の元配列を使う。
    function patternFor(name) {
        var db = DataManager.loadCustomData && DataManager.loadCustomData();
        var row = db && db[name];
        return row ? String(row[18] || '') : '';
    }

    // 読込済みのPNGだけを一度調べる。MV本体のBitmapに別のキャンバスを作らない。
    // 描画中心の左右・上下で遠い方を記録し、片寄った文字や縁取りも含める。
    var bounds = new WeakMap();
    function measure(bitmap) {
        if (bounds.has(bitmap)) return bounds.get(bitmap);
        var w = bitmap.width, h = bitmap.height;
        var image = bitmap._image || bitmap.__canvas;
        if (!image || !w || !h) return null;
        var canvas, result = null;
        try {
            canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            var ctx = canvas.getContext('2d', {willReadFrequently:true});
            ctx.drawImage(image, 0, 0);
            var data = ctx.getImageData(0, 0, w, h).data;
            var rx = 0, ry = 0;
            for (var y = 0; y < h; y++) {
                var row = y * w * 4 + 3;
                var left = 0, right = w;
                while (left < w && !data[row + left * 4]) left++;
                if (left === w) continue;
                while (!data[row + (right - 1) * 4]) right--;
                rx = Math.max(rx, w / 2 - left, right - w / 2);
                ry = Math.max(ry, h / 2 - y, y + 1 - h / 2);
            }
            if (rx && ry) result = {x:rx, y:ry};
        } catch (e) {
            // ブラウザ側で画素の読み出しが制限されたときも問題と炎を同時に表示する。
        } finally {
            if (canvas) canvas.width = canvas.height = 0;
        }
        bounds.set(bitmap, result);
        return result;
    }

    function bitmapFactor(bitmap, name) {
        if (!bitmap || !bitmap.width) return 0;
        var fallback = factor(bitmap.width);
        if (fallback === 1) return 1;
        var pattern = patternFor(name);
        if (!/^[12]{8,10}$/.test(pattern)) return fallback;
        var size = measure(bitmap);
        if (!size) {
            var large = pattern.replace(/1/g, '').length;
            size = {x:Math.min(bitmap.width / 2, pattern.length * 80 + large * 25 + 8), y:130};
        }
        // 解説・チェッカーの40%表示で左右260px、上下52px以内。
        // 10字は左右266pxまで使い、枠に収まる限り指定の0.666を維持する。
        var halfWidth = pattern.length === 10 ? 665 : 650;
        return Math.min(caps[pattern.length], halfWidth / size.x, 130 / size.y);
    }

    // ピクチャ、炎の表示倍率を共有。未読込の0やBitmap本体をセーブに残さない。
    var scales = Object.create(null);
    var waiting = new WeakMap();
    function pictureFactor(picture) {
        var source = picture._kgoWidthSource;
        if (scales[source]) return scales[source];
        var bitmap = waiting.get(picture) || ImageManager.loadPicture(source);
        if (!bitmap.isReady() || !bitmap.width) {
            if (!bitmap.isError()) waiting.set(picture, bitmap);
            else waiting.delete(picture);
            return 0;
        }
        waiting.delete(picture);
        var scale = bitmapFactor(bitmap, source);
        if (factor(bitmap.width) === 1 || patternFor(source)) scales[source] = scale;
        return scale;
    }

    // スロット番号は他の画面でも共用。showPictureで新規生成された対象だけに印を付ける。
    function show(args, source) {
        $gameScreen.showPicture.apply($gameScreen, args);
        var picture = $gameScreen.picture(args[0]);
        if (picture && !picture.dTextInfo && typeof source === 'string' &&
            source.length && !/^[\s\[]/.test(source)) {
            picture._kgoWidthSource = source;
        }
    }
    function showQuestion(id, name) {
        show(arguments, name);
    }
    function showFlame() {
        var name = $gameVariables.value(8);
        show(arguments, name);
        alignFlame($gameScreen.picture(arguments[0]), patternFor(name));
    }

    // EasingPictureが補間する内部値は変更しない。表示用の値だけを毎回1度補正。
    var scaleX = Game_Picture.prototype.scaleX;
    var scaleY = Game_Picture.prototype.scaleY;
    Game_Picture.prototype.scaleX = function() {
        var value = scaleX.call(this);
        if (this._kgoWidthSource) value *= pictureFactor(this);
        return this._kgoFireStretch ? value * this._kgoFireStretch : value;
    };
    Game_Picture.prototype.scaleY = function() {
        var value = scaleY.call(this);
        return this._kgoWidthSource ? value * pictureFactor(this) : value;
    };
    var pictureX = Game_Picture.prototype.x;
    Game_Picture.prototype.x = function() {
        var x = pictureX.call(this);
        return this._kgoFireDx ? x + this._kgoFireDx * this.scaleX() / 100 : x;
    };

    // CE0330・0672 は ±1/10/100。EV002 の数値入力確定時だけ step=0。
    // V681 は選択中のレベル・コース・環境ごとの収録数。範囲外の移動先を
    // 途中で V6 に書き込まない。端にいるときは音だけ鳴らし再読込しない。
    function moveChecker(step, cursor) {
        var limit = Number($gameVariables.value(681));
        var current = Number($gameVariables.value(6));
        var target = current + step;
        var outside = !(limit >= 1) || target < 1 || target > limit;
        var se = outside ? 'Cancel' : cursor;
        if (se) AudioManager.playSe({name:se, volume:90, pitch:100, pan:0});
        if (!(limit >= 1)) return false;
        var next = Math.max(1, Math.min(target, limit));
        if (next === current) return step === 0;
        $gameVariables.setValue(6, next);
        return true;
    }

    // アプリの問題チェッカー（130/131）、EV002とCE0672（90/91）専用。
    // CE0092で左右対称に短縮済みの配列と、表示する問題名を同時に確定する。
    // 静止画なので表示用の倍率を直接渡し、出題用のgetter補正は付けない。
    function showChecker(flameId) {
        var screen = $gameScreen;
        var questionId = flameId + 1;
        var name = $gameVariables.value(8);
        var key = String($gameVariables.value(18));
        var x = $gameVariables.value(128);
        var y = $gameVariables.value(129);
        var base = Number($gameVariables.value(1605)) || 40;
        var fireBase = base * 1.6;
        if (typeof name !== 'string' || !name || /^[\s\[]/.test(name)) {
            screen.erasePicture(flameId);
            screen.erasePicture(questionId);
            return;
        }

        var bitmap = ImageManager.loadPicture(name);
        var ratio = bitmap.isReady() ? bitmapFactor(bitmap, name) : 0;
        var fireSize = fireBase * ratio;
        var size = base * ratio;
        var fire = null;
        if (/^[12]+$/.test(key) && key.indexOf('2') >= 0) {
            screen.showPicture(flameId, 'Fl_' + key + '_0001', 1,
                               x + 3, y + 3, fireSize, fireSize, 255, 1);
            fire = screen.picture(flameId);
            var full = patternFor(name);
            alignFlame(fire, full);
            if (/^[12]{8,10}$/.test(full)) {
                fire._kgoCheckerFrame = {x:x, y:y};
            }
        } else {
            screen.erasePicture(flameId);
        }
        screen.showPicture(questionId, name, 1, x, y, size, size, 255, 0);
        if (ratio) return;

        // 未読込のときは両方を0％で待機。連打、再入場、閲覧制限の表示後に
        // 古い画像の読み込みが終わっても新しいページには触れない。
        var question = screen.picture(questionId);
        bitmap.addLoadListener(function(loaded) {
            if ($gameScreen !== screen || screen.picture(questionId) !== question ||
                    !question || question.name() !== name || !loaded.width) return;
            var r = bitmapFactor(loaded, name);
            setCheckerScale(question, base * r);
            if (fire && screen.picture(flameId) === fire) {
                setCheckerScale(fire, fireBase * r);
            }
        });
    }

    // 移動のないチェッカー画像だけ、MVの現在値と目標値を同時にそろえる。
    function setCheckerScale(picture, percent) {
        picture._scaleX = picture._targetScaleX = percent;
        picture._scaleY = picture._targetScaleY = percent;
    }

    // 40%表示のチェッカーでは炎の上端が枠を越えるため、静止画の発光だけを
    // Com_ans内側に制限。PictureAnimationが毎フレーム設定する通常の全画面枠に代える。
    // anchorを元画像の中心に合わせたまま、文字と炎の位置関係を保つ。
    var updateFrame = Sprite_Picture.prototype.updateAnimationFrame;
    if (updateFrame) {
        Sprite_Picture.prototype.updateAnimationFrame = function(sprite, cell) {
            var picture = this.picture();
            var frame = picture && picture._kgoCheckerFrame;
            var b = sprite.bitmap;
            if (!frame || sprite !== this || !b || !b.width || !b.height ||
                    !(sprite.scale.x > 0 && sprite.scale.y > 0)) {
                return updateFrame.apply(this, arguments);
            }
            var cx = b.width / 2, cy = b.height / 2;
            var dx = frame.x - sprite.x, dy = frame.y - sprite.y;
            var l = Math.max(0, Math.ceil(cx + (dx - 264) / sprite.scale.x));
            var r = Math.min(b.width, Math.floor(cx + (dx + 267) / sprite.scale.x));
            var t = Math.max(0, Math.ceil(cy + (dy - 93) / sprite.scale.y));
            var bottom = Math.min(b.height, Math.floor(cy + (dy + 57) / sprite.scale.y));
            if (r <= l || bottom <= t) return sprite.setFrame(0, 0, 0, 0);
            sprite.setFrame(l, t, r - l, bottom - t);
            sprite.anchor.x = (cx - l) / (r - l);
            sprite.anchor.y = (cy - t) / (bottom - t);
        };
    }

    // 付属のFl連番で存在する、連続した大字1～9個の左右の小字数の差。
    // 例：大字2個は Fl_2211111 ～ Fl_1111122（差 -5 ～ +5）。
    var minDiff = [0, -6, -5, -4, -3, -1, 0, 0, 0, 0];
    var maxDiff = [0,  5,  5,  4,  3,  1, 0, 0, 0, 0];
    function longFlame(text) {
        if (text.length < 8 || text.length > 10) return null;
        var parts = /^(1*)(2+)(1*)$/.exec(text);
        if (!parts) return null;
        var count = Math.min(9, parts[2].length);
        var diff = parts[1].length - parts[3].length;
        var used = Math.max(minDiff[count], Math.min(diff, maxDiff[count]));
        return {
            key: '1'.repeat(Math.max(0, used)) + '2'.repeat(count) + '1'.repeat(Math.max(0, -used)),
            dx: (diff - used) * 50,
            stretch: parts[2].length / count
        };
    }

    function alignFlame(picture, full) {
        var layout = longFlame(full);
        if (!picture || !layout) return;
        // 炎画像の50pxは文字画像の小字半個分。移動中も現在の倍率で補正する。
        if (layout.dx) picture._kgoFireDx = layout.dx;
        if (layout.stretch !== 1) picture._kgoFireStretch = layout.stretch;
    }

    function flameKey(value) {
        var text = String(value);
        if (!/^[12]+$/.test(text)) return value;
        var layout = longFlame(text);
        if (layout) return layout.key;
        var start = 0, end = text.length;
        while (end - start > 2 && text[start] === '1' && text[end - 1] === '1') {
            start++;
            end--;
        }
        return start ? text.slice(start, end) : value;
    }

    // 同梱のLn連番がある配列のみ専用演出。ほかの配列は通常の炎を使う。
    function voidPrefix(key) {
        return /^(2|21111)$/.test(String(key)) ? 'Ln_' : 'Fl_';
    }

    return {
        factor: factor,
        bitmapFactor: bitmapFactor,
        showQuestion: showQuestion,
        showChecker: showChecker,
        moveChecker: moveChecker,
        showFlame: showFlame,
        flameKey: flameKey,
        voidPrefix: voidPrefix
    };
})();
