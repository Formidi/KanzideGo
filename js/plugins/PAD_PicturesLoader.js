//=============================================================================
// PAD_PicturesLoader.js
// realizefactory が独自に作成
// 作者: realizefactory / 更新日: 2026-12-20
//=============================================================================
/*:
 * @plugindesc PADアセット対応ピクチャ表示（カテゴリ別プリロード）※Android版専用
 * @author realizefactory
 *
 * @help
 * ■ Android版専用です。iOS版・PC版ではOFFにしてください。
 *
 * ■ 何をするか
 * ・敵画像（Enemy_ で始まるピクチャ）を asset_pack から読み込んで表示します。
 * ・PAD_PicturesLoader.preloadCategory("A") のように、A〜F のカテゴリ別に
 *   敵画像をまとめて先読みします（コモンイベントのスクリプトから呼び出し）。
 *
 * ■ 敵画像を変えたとき（プラグインの修正が要るかどうか）
 * ・絵の差し替え、枚数の増減 …… 修正は不要です。枚数は自動で合わせます。
 * ・新しい名前の敵を追加 …… 修正しなくても表示はできます。先読みもしたい
 *   ときだけ、下の「設定：先読みする敵画像」の該当カテゴリに1行足します。
 *     例）{ prefix: "Enemy_05A_", start: 1, end: 40 },
 *   前の行の最後に「,」があるかも確認してください。end は目安の枚数です。
 * ・画像名は Enemy_01A_001 のように、001 から始まる3桁の連番にします。
 *   途中の番号が抜けると、目安より後ろは抜けた所で先読みが止まります
 *   （止まった先の画像も、表示するときに読み込みます）。
 *
 * ■ ボーナスの敵（カテゴリF）
 * 各敵の1枚目だけを先読みします（計3枚）。2枚目以降のコマは
 * PictureAnimation が通常の img/pictures から読むため、先読みしても使われません。
 * 演出を showPicture で1コマずつ出す形に変えたときは、設定の F の行から
 * 「, fixed: true」を消すと、全部のコマを先読みするようになります。
 *
 * ■ 先読み画像の解放（2026-12-20 追加）
 * 先読みした画像が溜まり続けてメモリ上限を超えるのを防ぐため、
 * ステージ開始とリトライ時に呼ばれる ImageManager.clear() に合わせて、
 * 画面に出ていない先読み画像を破棄します。表示中の画像は残します。
 * イベント側の変更は不要です。
 *
 * ■ そのほかの改善（2026-12-20）
 * ・ステージ開始とリトライ時に、前のステージの先読みが途中なら中止します。
 *   先読みされていない敵画像は、表示するときに自動で読み込みます。
 * ・読み込みに失敗した敵画像は、次に表示・先読みするときに読み直します。
 * ・1枚ごとのログ出力と、表示のたびに動いていた不要なタイマーをなくしました。
 */

var PAD_PicturesLoader = PAD_PicturesLoader || {};

(function() {

    //===========================
    // 設定：先読みする敵画像（カテゴリ別）
    // end は「目安の枚数」。画像が増減しても直さなくてよい（実際の枚数に自動で合わせる）。
    // 新しい名前の敵を先読みに加えるときだけ、該当カテゴリに1行足す。
    // fixed: true を付けると、枚数の自動調整をせず end の枚数だけ読む。
    //===========================
    const categoryPatterns = {
        A: [
            { prefix: "Enemy_01A_", start: 1, end: 52 },
            { prefix: "Enemy_02A_", start: 1, end: 55 },
            { prefix: "Enemy_03A_", start: 1, end: 53 },
            { prefix: "Enemy_04Aa_", start: 1, end: 62 },
            { prefix: "Enemy_04Ab_", start: 1, end: 30 },
            { prefix: "Enemy_04Ac_", start: 1, end: 61 }
        ],
        B: [
            { prefix: "Enemy_01B_", start: 1, end: 52 },
            { prefix: "Enemy_02B_", start: 1, end: 52 },
            { prefix: "Enemy_03B_", start: 1, end: 52 },
            { prefix: "Enemy_04Ba_", start: 1, end: 57 },
            { prefix: "Enemy_04Bb_", start: 1, end: 38 },
            { prefix: "Enemy_04Bc_", start: 1, end: 61 }
        ],
        C: [
            { prefix: "Enemy_01C_", start: 1, end: 52 },
            { prefix: "Enemy_02C_", start: 1, end: 53 },
            { prefix: "Enemy_03C_", start: 1, end: 54 },
            { prefix: "Enemy_04Ca_", start: 1, end: 59 },
            { prefix: "Enemy_04Cb_", start: 1, end: 42 },
            { prefix: "Enemy_04Cc_", start: 1, end: 60 }
        ],
        D: [
            { prefix: "Enemy_01D_", start: 1, end: 51 },
            { prefix: "Enemy_02D_", start: 1, end: 53 },
            { prefix: "Enemy_03D_", start: 1, end: 53 },
            { prefix: "Enemy_04Da_", start: 1, end: 61 },
            { prefix: "Enemy_04Db_", start: 1, end: 29 },
            { prefix: "Enemy_04Dc_", start: 1, end: 60 }
        ],
        E: [
            { prefix: "Enemy_04Za_", start: 1, end: 61 },
            { prefix: "Enemy_04Zb_", start: 1, end: 29 },
            { prefix: "Enemy_04Zc_", start: 1, end: 40 }
        ],
        // ボーナスの敵。2枚目以降のコマは PictureAnimation が img/pictures から読むので、1枚目だけでよい
        F: [
            { prefix: "Enemy_Ba_", start: 1, end: 1, fixed: true },
            { prefix: "Enemy_Bb_", start: 1, end: 1, fixed: true },
            { prefix: "Enemy_Bc_", start: 1, end: 1, fixed: true }
        ]
    };

    // 読み込んだ敵画像の保管場所（画像名 → Bitmap）
    PAD_PicturesLoader.preloadBitmaps = {};

    // 先読みの世代番号。ImageManager.clear() のたびに増やし、古い先読みを中止する
    let preloadGeneration = 0;

    //===========================
    // PAD専用ロード関数（キャッシュ対応）
    //===========================
    Bitmap.loadPadPicture = function(name) {
        if (PAD_PicturesLoader.preloadBitmaps[name]) {
            return PAD_PicturesLoader.preloadBitmaps[name];
        }

        const bitmap = new Bitmap();
        bitmap._image = new Image();

        bitmap._image.onload  = function() { if(bitmap._image) bitmap._onLoad(); };
        bitmap._image.onerror = function() { if(bitmap._image) bitmap._onError(); };

        // 失敗した画像は保管場所から外し、次に呼ばれたときに読み直す
        // （onerror は表示処理側で差し替えられることがあるため、別に登録する）
        bitmap._image.addEventListener("error", function() {
            if (PAD_PicturesLoader.preloadBitmaps[name] === bitmap) {
                delete PAD_PicturesLoader.preloadBitmaps[name];
            }
        });

        const path = "asset_pack/img/pictures/" + encodeURIComponent(name) + ".png";
        bitmap._image.src = path;

        PAD_PicturesLoader.preloadBitmaps[name] = bitmap;
        return bitmap;
    };

    //===========================
    // カテゴリ別プリロード
    // 1. 目安の枚数ぶんを、50枚ずつ0.1秒おきに読む
    // 2. 読み終えたら、目安の次の番号から1枚ずつ確かめ、画像がある限り続けて読む
    //===========================
    const makeName = (prefix, num) => prefix + String(num).padStart(3, "0");

    // 画像の読み込みが終わったら、成功(true)か失敗(false)かを callback に渡す
    const whenLoaded = (bitmap, callback) => {
        const image = bitmap._image;
        if (!image) {
            callback(false);
        } else if (image.complete) {
            callback(image.naturalWidth > 0);
        } else {
            image.addEventListener("load", () => callback(true));
            image.addEventListener("error", () => callback(false));
        }
    };

    PAD_PicturesLoader.preloadCategory = function(category) {
        if (!categoryPatterns[category]) return;

        const patterns = categoryPatterns[category];
        const allNames = [];
        patterns.forEach(p => {
            for (let i = p.start; i <= p.end; i++) {
                allNames.push(makeName(p.prefix, i));
            }
        });

        // 目安より後ろの画像を、見つからなくなるまで読む
        const preloadExtra = (prefix, num) => {
            if (generation !== preloadGeneration) return;
            whenLoaded(Bitmap.loadPadPicture(makeName(prefix, num)), found => {
                if (found) preloadExtra(prefix, num + 1);
            });
        };

        // 分割プリロード（負荷軽減）
        let index = 0;
        const batchSize = 50;
        const interval = 100;
        const generation = preloadGeneration;

        const preloadBatch = () => {
            // 途中で ImageManager.clear() が呼ばれていたら、残りは読まない
            if (generation !== preloadGeneration) return;

            allNames.slice(index, index + batchSize).forEach(name => Bitmap.loadPadPicture(name));
            index += batchSize;
            if (index < allNames.length) {
                setTimeout(preloadBatch, interval);
            } else {
                patterns.filter(p => !p.fixed).forEach(p => preloadExtra(p.prefix, p.end + 1));
            }
        };

        preloadBatch();
    };

    //===========================
    // $gameScreen.showPicture オーバーライド
    // ここでは画像を渡すだけ。画面への反映は下の Sprite_Picture.loadBitmap が行う
    //===========================
    const _Game_Screen_showPicture = Game_Screen.prototype.showPicture;
    Game_Screen.prototype.showPicture = function(pictureId, name, origin, x, y, scaleX, scaleY, opacity, blendMode) {

        _Game_Screen_showPicture.call(this, pictureId, name, origin, x, y, scaleX, scaleY, opacity, blendMode);

        // name が null/undefined/非文字列でも安全！
        if (typeof name !== "string" || !name.startsWith("Enemy_")) {
            return;
        }

        const pic = this.picture(pictureId);
        if (!pic) return;

        pic._padBitmap = Bitmap.loadPadPicture(name);
    };

    //===========================
    // Sprite_Picture のロード差し替え
    //===========================
    const _Sprite_Picture_loadBitmap = Sprite_Picture.prototype.loadBitmap;
    Sprite_Picture.prototype.loadBitmap = function() {
        const pic = this.picture();
        if (pic && pic._padBitmap) {
            this.bitmap = pic._padBitmap;
            return;
        }
        _Sprite_Picture_loadBitmap.call(this);
    };

    //===========================
    // 先読み画像の解放（2026-12-20 追加）
    //===========================
    // 画面で使用中の PAD 先読み画像を集める
    function collectInUse() {
        var used = [];
        if (typeof $gameScreen !== 'undefined' && $gameScreen && $gameScreen._pictures) {
            $gameScreen._pictures.forEach(function(p) {
                if (p && p._padBitmap) used.push(p._padBitmap);
            });
        }
        var scene = SceneManager._scene;
        var cont = scene && scene._spriteset && scene._spriteset._pictureContainer;
        if (cont && cont.children) {
            cont.children.forEach(function(s) {
                if (s && s.bitmap) used.push(s.bitmap);
            });
        }
        return used;
    }

    // 1枚分のメモリ（Pixiテクスチャ・canvas・Image）を手放す
    function releaseBitmap(bitmap) {
        try {
            if (bitmap.__baseTexture) {
                bitmap.__baseTexture.destroy();
                bitmap.__baseTexture = null;
            }
            if (bitmap.__canvas) {
                bitmap.__canvas.width = 1;
                bitmap.__canvas.height = 1;
            }
            if (bitmap._image) {
                bitmap._image.onload = null;
                bitmap._image.onerror = null;
                bitmap._image.src = '';
                bitmap._image = null;
            }
        } catch (e) {
            console.warn('PAD_PicturesLoader: 解放に失敗', e);
        }
    }

    function releaseUnused() {
        var store = PAD_PicturesLoader.preloadBitmaps;
        var used = collectInUse();
        var count = 0;
        Object.keys(store).forEach(function(name) {
            var bitmap = store[name];
            if (used.indexOf(bitmap) >= 0) return;
            delete store[name];
            releaseBitmap(bitmap);
            count++;
        });
        if (count > 0) console.log('PAD_PicturesLoader: 先読み画像を解放 ' + count + '枚');
    }

    var _ImageManager_clear = ImageManager.clear;
    ImageManager.clear = function() {
        _ImageManager_clear.apply(this, arguments);
        preloadGeneration++; // 進行中の先読みを中止
        releaseUnused();
    };
})();