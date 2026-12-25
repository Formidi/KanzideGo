//=============================================================================
// PLiCy_RewardAd.js
// PLiCyパートナープログラム用 リワード広告プラグイン（RPGツクールMV / MZ 共通）
// ----------------------------------------------------------------------------
// (C) Ukidakensetsu co.,ltd / PLiCy
// Version 1.2.0  2026/11/29
//=============================================================================
/*:
 * @target MZ MV
 * @plugindesc PLiCyでリワード広告などを表示します
 *
 * @param ShowPrerollOnBoot
 * @text ゲームを始めたときに広告を出す
 * @desc ONにすると、ゲームを起動したときに広告を1回表示します（PLiCyが許可した作品だけ）。
 * @type boolean
 * @on 出す
 * @off 出さない
 * @default false
 * @author PLiCy
 * @url https://plicy.net/
 *
 * @command ShowRewarded
 * @text リワード広告を表示
 * @desc 結果を変数に入れます。1なら最後まで見たので、お礼を渡してください。
 *
 * @arg variableId
 * @text 結果を入れる変数
 * @desc 1：広告を最後まで見た　-1：広告を途中で閉じた　-2：広告を出せなかった（見終わったことを確認できなかった場合を含む）　-3：広告閲覧数の上限に達した。マイナスなら、お礼は渡しません
 * @type variable
 * @default 1
 *
 * @arg switchId
 * @text 広告を最後まで見たかを入れるスイッチ（任意）
 * @desc 広告を最後まで見たらON、それ以外はOFFになります。0なら使いません。
 * @type switch
 * @default 0
 *
 * @command ShowInterstitial
 * @text 区切りの広告を表示
 * @desc 章の切り替えなどで広告を表示します（出せないときは何もせずに進みます）。
 *
 * @arg switchId
 * @text 表示できたかを入れるスイッチ（任意）
 * @desc 広告を表示できたらON、出せなかったらOFFになります。0なら使いません。
 * @type switch
 * @default 0
 *
 * @command ShowPreroll
 * @text ゲームを始めたときの広告を表示
 * @desc タイトル画面の前などで広告を表示します。ページを開くごとに1回だけです（出せないときは何もせずに進みます）。
 *
 * @arg switchId
 * @text 表示できたかを入れるスイッチ（任意）
 * @desc 広告を表示できたらON、出せなかったらOFFになります。0なら使いません。
 * @type switch
 * @default 0
 *
 * @command ShowBanner
 * @text バナーを表示
 * @desc 画面の上か下にバナーを表示します。メニュー画面など、プレイの邪魔にならない場面で使ってください。イベントは待ちません。
 *
 * @arg position
 * @text 場所
 * @type select
 * @option 下
 * @value bottom
 * @option 上
 * @value top
 * @default bottom
 *
 * @arg switchId
 * @text 表示できたかを入れるスイッチ（任意）
 * @desc 表示できたらON、出せなかったらOFFになります（数秒あとに決まります）。0なら使いません。
 * @type switch
 * @default 0
 *
 * @command HideBanner
 * @text バナーを消す
 *
 * @command ShowVideo
 * @text 小さな動画広告を表示
 * @desc 画面の隅に小さな動画広告を表示します。終わると自動で消えます。イベントは待ちません。
 *
 * @arg position
 * @text 場所
 * @type select
 * @option 右下
 * @value bottom-right
 * @option 左下
 * @value bottom-left
 * @option 右上
 * @value top-right
 * @option 左上
 * @value top-left
 * @default bottom-right
 *
 * @arg switchId
 * @text 表示できたかを入れるスイッチ（任意）
 * @desc 表示できたらON、出せなかったらOFFになります（数秒あとに決まります）。0なら使いません。
 * @type switch
 * @default 0
 *
 * @command HideVideo
 * @text 小さな動画広告を消す
 *
 * @command CheckAvailable
 * @text リワード広告を出せるか調べる
 * @desc 今リワード広告を出せるならスイッチがONになります。「広告を見て復活」の選択肢を出すかどうかに使います。
 *
 * @arg switchId
 * @text 結果を入れるスイッチ
 * @type switch
 * @default 2
 *
 * @help
 * PLiCyで公開しているゲームの中に、広告を表示するためのプラグインです。
 * 広告の収益は、PLiCyパートナープログラムの規約に沿ってクリエイターに分配されます。
 * （パートナーとして承認され、広告を有効にしたゲームでだけ本物の広告が出ます）
 *
 * ■ 使い方（MZ）
 *   プラグインコマンド「リワード広告を表示」で、結果を入れる変数を選びます。
 *   広告が終わるまでイベントは待ちます。
 *   そのあと「条件分岐：変数が1」でお礼（復活・アイテムなど）を渡してください。
 *
 * ■ 結果の数字
 *     1：広告を最後まで見た（お礼を渡す）
 *    -1：広告を途中で閉じた
 *    -2：広告を出せなかった（広告がない・通信エラー・見終わったことを確認できなかったなど）
 *    -3：広告閲覧数の上限に達した（前に見てから、決められた時間がたっていない）
 *   マイナスは、どれもお礼を渡さない結果です
 *   例：3なら「今は広告を用意できませんでした」と表示して、別の選択肢に戻す
 *   ※3のときにお礼を渡すかどうかはクリエイターが決めてかまいません
 *
 * ■ ゲームを始めたときの広告
 *   プラグインの設定「ゲームを始めたときに広告を出す」をONにすると、起動したときに1回表示します。
 *   出す場面を自分で決めたいときは、プラグインコマンド「ゲームを始めたときの広告を表示」を使ってください。
 *   どちらも、ページを開くごとに1回だけです。PLiCyが許可した作品でだけ表示されます。
 *
 * ■ 使い方（MV）プラグインコマンド
 *   PLiCyAd rewarded 5       … リワード広告。結果の数字を変数5番に入れる（1なら最後まで見た）
 *   PLiCyAd rewarded 5 1     … あわせて、最後まで見たかをスイッチ1番に入れる（スイッチは省略可）
 *   PLiCyAd interstitial 3   … 区切りの広告。表示できたかをスイッチ3番に入れる（省略可）
 *   PLiCyAd preroll 3        … ゲームを始めたときの広告。表示できたかをスイッチ3番に入れる（省略可）
 *   PLiCyAd available 2      … リワード広告を出せるかをスイッチ2番に入れる
 *   PLiCyAd banner bottom 4  … バナーを下に表示（top で上）。表示できたかをスイッチ4番に入れる（省略可）
 *   PLiCyAd banner hide      … バナーを消す
 *   PLiCyAd video bottom-right 6 … 小さな動画広告を右下に表示（bottom-left / top-right / top-left）
 *   PLiCyAd video hide       … 小さな動画広告を消す
 *
 * ■ バナーと動画広告について
 *   作品ごとにPLiCyが許可したときだけ表示されます。許可がないときは何も起きません。
 *   場面が変わっても自動では消えないので、プレイに戻るときは「バナーを消す」を使ってください。
 *
 * ■ おすすめの置き方
 *   ・ゲームオーバー後に「広告を見てその場から復活する／しない」を選ばせる
 *   ・プレイヤーが自分で選んだときだけリワード広告を出す
 *   ・見なくても最後まで遊べるようにする
 *   ・「作者を応援するために広告を見て」などの呼びかけは禁止です
 *
 * ■ テストについて
 *   PLiCyにアップロードしたあとの、自分の動作確認画面では「テスト広告」が出ます。
 *   エディタのテストプレイでは広告の機能は動きません（PLiCyの上でだけ動く仕組みのため）。
 *   PLiCy以外（ほかのサイトやSteamなどの製品版）では広告の機能が止まります。
 *   「広告を見る」の選択肢は、「リワード広告を出せるか確かめる」のスイッチがONのときだけ出してください。
 *   PLiCy以外ではOFFになるので、選択肢が出ずにそのままゲームが進みます。
 *   本物の広告を自分で何度も再生・クリックすると不正とみなされるため、
 *   動作確認はテスト広告で行ってください。
 *
 * ■ 広告中のゲーム
 *   全画面の広告（リワード広告・区切りの広告・始めたときの広告）が表示されている間は、
 *   ゲーム全体を止めます（並列処理・タイマー・キャラクターの移動・戦闘の時間・キー入力・音）。
 *   広告の最中に戦闘が始まったり、プレイヤーが動いたりすることはありません。
 *   バナーと小さな動画広告はプレイを止めない広告なので、ゲームは止めません。
 */
(function(){
    "use strict";
    var PLUGIN_NAME = "PLiCy_RewardAd";

    // ---- 共通スクリプト（PLiCyAds）の用意 ----
    // 共通スクリプト（PLiCyAds）は、PLiCyで公開しているゲームにだけPLiCyのサーバーが差し込む。プラグインから外部に読み込みに行くことはしない（ほかのサイトや製品版で、外部のプログラムを動かさないため）
    function loadCore(){
        if(window.PLiCyAds) hookAudio(window.PLiCyAds);
        return Promise.resolve(window.PLiCyAds || null);
    }
    // ---- 広告の間はゲーム全体を止める ----
    // シーンの更新・入力・シーンの切り替えを止める（画面の描画だけ続ける）
    var adPaused = false;
    function pauseGame(){
        if(adPaused) return;
        adPaused = true;
        try{ if(WebAudio._context && WebAudio._context.suspend) WebAudio._context.suspend(); }catch(e){}
        try{ Input.clear(); TouchInput.clear(); }catch(e){}
    }
    function resumeGame(){
        if(!adPaused) return;
        adPaused = false;
        try{ if(WebAudio._context && WebAudio._context.resume) WebAudio._context.resume(); }catch(e){}
        try{ Input.clear(); TouchInput.clear(); }catch(e){}
    }
    ["updateInputData", "changeScene", "updateScene"].forEach(function(name){
        var original = SceneManager[name];
        if(typeof original !== "function") return;
        SceneManager[name] = function(){
            if(adPaused) return;
            return original.apply(this, arguments);
        };
    });
    var hooked = false;
    function hookAudio(ads){
        if(hooked) return;
        hooked = true;
        ads.on("pause", pauseGame);
        ads.on("resume", resumeGame);
        //プラグインより先に始まった広告（ゲームを始めたときの広告）にも合わせる
        if(typeof ads.isPaused === "function" && ads.isPaused()) pauseGame();
    }
    if(window.PLiCyAds) hookAudio(window.PLiCyAds);

    // ---- ゲームを始めたときの広告（プラグインの設定でONのとき） ----
    var params = PluginManager.parameters(PLUGIN_NAME) || {};
    if(String(params.ShowPrerollOnBoot) === "true"){
        var _bootStart = Scene_Boot.prototype.start;
        Scene_Boot.prototype.start = function(){
            _bootStart.apply(this, arguments);
            loadCore().then(function(ads){
                if(ads && typeof ads.showPreroll === "function") ads.showPreroll();
            });
        };
    }

    // ---- イベントの待機 ----
    var _updateWaitMode = Game_Interpreter.prototype.updateWaitMode;
    Game_Interpreter.prototype.updateWaitMode = function(){
        if(this._waitMode === "plicyAd"){
            if(this._plicyAdWaiting) return true;
            this._waitMode = "";
            return false;
        }
        return _updateWaitMode.call(this);
    };

    function setSwitch(id, value){
        id = Number(id) || 0;
        if(id > 0) $gameSwitches.setValue(id, !!value);
    }
    function setVariable(id, value){
        id = Number(id) || 0;
        if(id > 0) $gameVariables.setValue(id, value);
    }
    //結果の数字：1 広告を最後まで見た / -1 広告を途中で閉じた / -2 広告を出せなかった / -3 広告閲覧数の上限に達した
    //1 は、Playgamaから「最後まで見た」の知らせ（rewarded）が届いたときだけ
    //表示のあとに通信が切れた・知らせが届かないまま時間切れになった場合は 3
    function resultCode(r){
        if(!r) return -2;
        if(r.rewarded) return 1;
        if(r.reason === "cooldown") return -3;
        if(r.shown && r.reason === "closed") return -1;
        return -2;
    }

    Game_Interpreter.prototype.plicyAdRewarded = function(switchId, variableId){
        var self = this;
        setSwitch(switchId, false);
        setVariable(variableId, 0);
        this._plicyAdWaiting = true;
        this.setWaitMode("plicyAd");
        loadCore().then(function(ads){
            if(!ads) return { shown: false, rewarded: false, reason: "error" };
            return ads.showRewarded();
        }).then(function(r){
            setSwitch(switchId, r && r.rewarded);
            setVariable(variableId, resultCode(r));
            self._plicyAdWaiting = false;
        }, function(){
            setVariable(variableId, 3);
            self._plicyAdWaiting = false;
        });
    };
    Game_Interpreter.prototype.plicyAdInterstitial = function(switchId){
        this.plicyAdFull("showInterstitial", switchId);
    };
    Game_Interpreter.prototype.plicyAdPreroll = function(switchId){
        this.plicyAdFull("showPreroll", switchId);
    };
    Game_Interpreter.prototype.plicyAdFull = function(method, switchId){
        var self = this;
        setSwitch(switchId, false);
        this._plicyAdWaiting = true;
        this.setWaitMode("plicyAd");
        loadCore().then(function(ads){
            return (ads && typeof ads[method] === "function") ? ads[method]() : null;
        }).then(function(r){
            setSwitch(switchId, r && r.shown);
            self._plicyAdWaiting = false;
        }, function(){
            self._plicyAdWaiting = false;
        });
    };
    //バナー・動画広告はイベントを止めない（表示できたかは、決まったときにスイッチへ入れる）
    function plicyAdPage(kind, position, switchId){
        setSwitch(switchId, false);
        loadCore().then(function(ads){
            if(!ads) return null;
            return (kind === "banner") ? ads.showBanner({ position: position }) : ads.showVideo({ position: position });
        }).then(function(r){
            setSwitch(switchId, r && r.shown);
        }, function(){});
    }
    function plicyAdHide(kind){
        if(!window.PLiCyAds) return;
        if(kind === "banner") window.PLiCyAds.hideBanner(); else window.PLiCyAds.hideVideo();
    }
    Game_Interpreter.prototype.plicyAdAvailable = function(switchId){
        var self = this;
        setSwitch(switchId, false);
        this._plicyAdWaiting = true;
        this.setWaitMode("plicyAd");
        loadCore().then(function(ads){
            setSwitch(switchId, !!(ads && ads.isAvailable()));
            self._plicyAdWaiting = false;
        }, function(){
            self._plicyAdWaiting = false;
        });
    };

    // ---- MZ：プラグインコマンド ----
    if(typeof PluginManager.registerCommand === "function"){
        PluginManager.registerCommand(PLUGIN_NAME, "ShowRewarded", function(args){
            this.plicyAdRewarded(args.switchId, args.variableId);
        });
        PluginManager.registerCommand(PLUGIN_NAME, "ShowInterstitial", function(args){
            this.plicyAdInterstitial(args.switchId);
        });
        PluginManager.registerCommand(PLUGIN_NAME, "ShowPreroll", function(args){
            this.plicyAdPreroll(args.switchId);
        });
        PluginManager.registerCommand(PLUGIN_NAME, "ShowBanner", function(args){
            plicyAdPage("banner", args.position || "bottom", args.switchId);
        });
        PluginManager.registerCommand(PLUGIN_NAME, "HideBanner", function(){
            plicyAdHide("banner");
        });
        PluginManager.registerCommand(PLUGIN_NAME, "ShowVideo", function(args){
            plicyAdPage("video", args.position || "bottom-right", args.switchId);
        });
        PluginManager.registerCommand(PLUGIN_NAME, "HideVideo", function(){
            plicyAdHide("video");
        });
        PluginManager.registerCommand(PLUGIN_NAME, "CheckAvailable", function(args){
            this.plicyAdAvailable(args.switchId);
        });
    }

    // ---- MV：プラグインコマンド ----
    var _pluginCommand = Game_Interpreter.prototype.pluginCommand;
    Game_Interpreter.prototype.pluginCommand = function(command, args){
        if(_pluginCommand) _pluginCommand.call(this, command, args);
        if(command !== "PLiCyAd") return;
        switch(String(args[0] || "").toLowerCase()){
            case "rewarded":     this.plicyAdRewarded(args[2], args[1]); break;//変数、スイッチ（省略可）の順
            case "interstitial": this.plicyAdInterstitial(args[1]); break;
            case "preroll":      this.plicyAdPreroll(args[1]); break;
            case "available":    this.plicyAdAvailable(args[1]); break;
            case "banner":
                if(String(args[1] || "").toLowerCase() === "hide") plicyAdHide("banner");
                else plicyAdPage("banner", String(args[1] || "bottom").toLowerCase(), args[2]);
                break;
            case "video":
                if(String(args[1] || "").toLowerCase() === "hide") plicyAdHide("video");
                else plicyAdPage("video", String(args[1] || "bottom-right").toLowerCase(), args[2]);
                break;
        }
    };
})();
