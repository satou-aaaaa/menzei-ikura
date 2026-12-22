// おみやげ免税いくら？の問題を作る（ブラウザと node の両方で使う）。
// 中身は、税関「海外旅行者の免税範囲」のページ（下の SRC）に書いてあることだけ（2026-11-22 に読んだ）。
// 扱うのは、入国するときの免税範囲（酒類・たばこ・香水・その他の品物）と年齢の決まりだけ。税金の額の計算はしない。
// 持ち込めない物の一覧は答えにしない。軽減税率どっち（keigen-zeiritsu）・なに税？（zeikin-nanizei）とは重ねない。
// 1問は、架空の帰国の場面（持ち物）を見て、免税になるかを選ぶ（正解したら2段目「どの決まり？」）か、免税範囲のしくみの問いに答える。
// 乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。同じ tag なら、どの端末でも同じ問題になる。
// KINDS・言い回し・まちがいの選び肢は、足すだけでも過去の日の問題が変わる（選ぶ範囲が変わるため）。公開したあとは変えず、変えるときは qa/run.mjs の PINS を作り直して PR に理由を書く。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];

  // 出典（画面の「なぜ」に出す）
  const SRC = {
    menzei: ["税関「海外旅行者の免税範囲」", "https://www.customs.go.jp/kaigairyoko/menzei.htm"],
  };

  // 免税になるか（4つ）
  const LEVELS = ["全部、免税になる", "免税の範囲をこえるので、税がかかる", "1個で20万円をこえるので、全額に税がかかる", "年齢の決まりで、免税にならない"];
  const stageOf = (i) => i;
  const RANGE = LEVELS;

  // 2段目「どの決まり？」の4つ（数は書かない）
  const GROUPS = {
    sake: { name: "酒類", sub: "ワイン・ウイスキーなど" },
    tabako: { name: "たばこ", sub: "紙巻・加熱式・葉巻" },
    kosui: { name: "香水", sub: "オーデコロンは含まない" },
    sonota: { name: "その他の品物", sub: "海外市価の合計額" },
  };
  const GRP_WHY = {
    sake: "酒類の免税範囲は3本（1本760mlのもの）です。20歳未満の人は、酒類は免税になりません。",
    tabako: "たばこは、紙巻たばこだけなら200本、加熱式たばこだけなら個装等10個、葉巻たばこだけなら50本です。20歳未満の人は免税になりません。",
    kosui: "香水の免税範囲は2オンスです。1オンスは約28mlで、オーデコロン・オードトワレは含まれません。",
    sonota: "その他の品物は海外市価の合計額20万円までです。1個で20万円をこえる品物は全額に税がかかります。",
  };

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  // part:shuffle:begin（shared-workflows の template/parts/data/shuffle.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function shuffle(R, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(R, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // part:shuffle:end
  // part:pickN:begin（shared-workflows の template/parts/data/pickN.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function pickN(R, a, n) { return shuffle(R, a).slice(0, n); }
  // part:pickN:end
  // part:freshTag:begin（shared-workflows の template/parts/data/freshTag.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function freshTag(tag, from) { const m = /\|(\d{4}-\d\d-\d\d):/.exec(String(tag || "")); return !m || m[1] >= from; }
  // part:freshTag:end
  // part:wrongByRank:begin（shared-workflows の template/parts/data/wrongByRank.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function wrongByRank(R, ans, pool, n) { const u = [...new Set(pool)].filter((v) => v !== ans), lo = u.filter((v) => v < ans), hi = u.filter((v) => v > ans); if (lo.length + hi.length < n) return pickN(R, u, n); const a = Math.max(0, n - hi.length), b = Math.min(n, lo.length), r = a + Math.floor(R() * (b - a + 1)); return [...pickN(R, lo, r), ...pickN(R, hi, n - r)]; }
  // part:wrongByRank:end
  const MEDIA = { kaeri: "帰国の荷物", sake: "酒類", tabako: "たばこ", kosui: "香水", sonota: "その他の品物", shikumi: "免税のしくみ" };

  // 選び肢：やさしいは3つ、ふつう・むずかしいは4つ
  function distract(R, a, lv) {
    const all = LEVELS.map((_, i) => i).filter((i) => i !== a);
    return pickN(R, all, lv === 0 ? 2 : 3);
  }
  // 場面の言い方（行き先と人。どれも架空）
  const TRIP = ["ハワイ", "台湾", "パリ", "ソウル"];
  const SIT = [
    (t, w, d) => `${t}から帰国。${w}の荷物は${d}。`,
    (t, w, d) => `${t}旅行のおみやげ。${w}が持ち帰るのは${d}。`,
    (t, w, d) => `${w}が${t}で買って持ち帰る物：${d}。`,
  ];
  // T：場面の問題。ds は持ち物の言い方（いくつか）、who は人（大人は "30歳の人" など）
  function scene(a, ds, whos, lv) {
    return (R) => {
      const si = ri(R, 0, SIT.length - 1), ti = ri(R, 0, TRIP.length - 1), di = ri(R, 0, ds.length - 1), wi = ri(R, 0, whos.length - 1), dd = distract(R, a, lv);
      const q = SIT[si](TRIP[ti], whos[wi], ds[di]) + "　免税になる？";
      return { type: "act", media: MEDIA.kaeri, q, opts: shuffle(R, [a, ...dd]).map((i) => LEVELS[i]), ans: LEVELS[a], rev: false, v: `${si}.${ti}.${di}.${wi}:${dd.join(".")}` };
    };
  }
  const ADULT = ["30歳の人", "45歳の人", "62歳の人"];
  const T = (id, lv, a, grp, ds, whos, name, look, key, why) => ({ id, lv, a, ans: LEVELS[a], grp, col: "kaeri", name, look, key, why, src: ["menzei"], make: scene(a, ds, whos, lv) });
  // 2027-01-02 以降の日と練習：選び肢が数（「50本」「250g」など）なら、正解より小さい選び肢の数を同じ割合で決める（正解が大きさの真ん中に集まる偏り 143/166 を直す）。過去の日は変えない
  // （QA が 2027-01-01 を固定しているので 01-02 から。足した候補は、どれも正解にならない数）
  const FRESH_FROM = "2027-01-02";
  let freshNow = false;
  const numOf = (o) => { const ms = String(o).match(/\d+/g); return ms && ms.length === 1 ? Number(ms[0]) : NaN; };
  const NEW_WS = new Set(["30本", "40本", "個装等2個", "個装等3個", "100万円", "150g", "750g", "約15ml", "約20ml", "180ml", "300ml"]);
  function wrongOf(R, ans, ws, n) {
    if (!freshNow) return pickN(R, ws.filter((x) => !NEW_WS.has(x)), n);
    const vals = [ans, ...ws].map(numOf);
    if (vals.some(isNaN) || new Set(vals).size !== vals.length) return pickN(R, ws, n);
    return wrongByRank(R, numOf(ans), ws.map(numOf), n).map((v) => ws.find((x) => numOf(x) === v));
  }
  // しくみの問題。ans：答え、ws：まちがいの選び肢の候補（やさしいは2つ、ほかは3つ使う）、sit：問いの言い方
  function fact(col, sit, ans, ws) {
    return (R, lv) => {
      const si = ri(R, 0, sit.length - 1), ds = wrongOf(R, ans, ws, lv === 0 ? 2 : 3);
      return { type: "fact", media: MEDIA[col], q: sit[si], opts: shuffle(R, [ans, ...ds]), ans, rev: false, v: `${si}:${ds.map((d) => ws.indexOf(d)).join(".")}` };
    };
  }
  const F = (id, lv, col, name, look, key, why, sit, ans, ws) => ({ id, lv, a: -1, ans, grp: null, col, name, look, key, why, src: ["menzei"], make: fact(col, sit, ans, ws) });
  const HON = ["1本", "2本", "3本", "4本", "5本", "6本", "10本"];

  const KINDS = [
    // ---- やさしい ----
    T("sake2", 0, 0, "sake", ["ワイン2本（1本750ml）", "ウイスキー2本（1本700ml）", "日本酒2本（1本720ml）"], ADULT, "酒類2本は免税", "3本までです。", "酒類は3本（1本760mlのもの）まで免税です。", "酒類の免税範囲は3本（1本760mlのもの）です。2本なら範囲内です。"),
    T("sake6", 0, 1, "sake", ["ワイン6本（1本750ml）", "ウイスキー6本（1本700ml）", "ビールの大びん6本（1本633ml）"], ADULT, "酒類6本は範囲をこえる", "3本までです。", "酒類は3本（1本760mlのもの）までが免税です。", "酒類の免税範囲は3本です。6本は範囲をこえるので、税がかかります。"),
    T("bag25", 0, 2, "sonota", ["1個25万円のバッグ", "1本25万円の腕時計", "1個25万円のネックレス"], ADULT, "1個25万円の品物は全額に税", "1個で20万円をこえています。", "1個で20万円をこえる品物は、その全額に税がかかります。", "1個で20万円をこえる品物、たとえば25万円のバッグは、25万円の全額に税がかかります。"),
    T("teen", 0, 3, "sake", ["ワイン1本（1本750ml）", "ウイスキー1本（1本700ml）", "日本酒1本（1本720ml）"], ["17歳の人", "18歳の人", "19歳の人"], "20歳未満の酒類は免税にならない", "持ち帰る人の年齢を見ます。", "20歳未満の人は、酒類とたばこは免税になりません。", "20歳未満の場合は、酒類とたばこは免税になりません。1本でも同じです。"),
    F("sake760", 0, "sake", "酒類の1本は760mlのもの", "ふつうのワインのびんくらいです。", "酒類の免税範囲の「1本」は、760mlのものです。", "酒類の免税範囲は3本で、1本は760mlのものです。",
      ["酒類の免税範囲の「1本」は、何mlのもの？", "酒類3本の「1本」の量は？", "免税範囲の酒類は1本あたり何ml？"], "760ml", ["350ml", "500ml", "1000ml", "1500ml", "2000ml", "180ml", "300ml"]),
    F("sake3", 0, "sake", "酒類は3本まで", "片手で持てるくらいの本数です。", "酒類の免税範囲は3本（1本760mlのもの）です。", "入国者1人あたりの酒類の免税範囲は3本（1本760mlのもの）です。",
      ["入国するとき、酒類は何本まで免税？", "酒類の免税範囲は何本？", "1人あたり、免税で持ち帰れる酒類の本数は？"], "3本", HON.filter((x) => x !== "3本")),
    // ---- ふつう ----
    T("kami1", 1, 0, "tabako", ["紙巻たばこ1カートン（200本）だけ", "紙巻たばこ10箱（1箱20本）だけ", "紙巻たばこ150本だけ"], ADULT, "紙巻たばこ200本までは免税", "紙巻たばこだけなら200本までです。", "紙巻たばこだけなら200本まで免税です。", "紙巻たばこだけの場合、免税範囲は200本です。範囲内なので免税です。"),
    T("kami2", 1, 1, "tabako", ["紙巻たばこ2カートン（400本）だけ", "紙巻たばこ15箱（1箱20本）だけ", "紙巻たばこ300本だけ"], ADULT, "紙巻たばこ200本をこえると税", "紙巻たばこだけなら200本までです。", "紙巻たばこだけなら200本までが免税です。", "紙巻たばこだけの場合、免税範囲は200本です。それをこえるので税がかかります。"),
    T("kosui1", 1, 0, "kosui", ["香水1びん（30ml）", "香水1びん（50ml）", "香水2びん（1びん20ml）"], ADULT, "香水2オンスまでは免税", "1オンスは約28mlです。", "香水は2オンス（1オンスは約28ml）まで免税です。", "香水の免税範囲は2オンスで、1オンスは約28mlです。この量なら範囲内です。"),
    T("kosui2", 1, 1, "kosui", ["香水2びん（1びん100ml）", "香水1びん（150ml）", "香水3びん（1びん50ml）"], ADULT, "香水2オンスをこえると税", "1オンスは約28mlです。", "香水は2オンス（1オンスは約28ml）までが免税です。", "香水の免税範囲は2オンス（約56ml）です。それをこえるので税がかかります。"),
    T("goukei15", 1, 0, "sonota", ["服とくつ、合わせて15万円", "カメラ8万円と服5万円", "時計10万円とかばん6万円"], ADULT, "その他の品物は合計20万円まで免税", "合計の額を見ます。", "その他の品物は、海外市価の合計額20万円まで免税です。", "その他の品物は、海外市価の合計額が20万円までなら免税です。"),
    T("goukei28", 1, 1, "sonota", ["かばん12万円と時計9万円と服7万円", "カメラ15万円とくつ8万円", "服10万円と時計10万円とかばん5万円"], ADULT, "合計が20万円をこえると、残りに税", "合計の額を見ます。どれも1個は20万円以下です。", "合計が20万円をこえると、20万円以内の品物が免税になり、残りに税がかかります。", "合計額が20万円をこえる場合、20万円以内におさまる品物が免税になり、残りの品物に税がかかります。"),
    T("tabakoteen", 1, 3, "tabako", ["紙巻たばこ1箱（20本）", "加熱式たばこ1箱", "葉巻たばこ2本"], ["17歳の人", "18歳の人", "19歳の人"], "20歳未満のたばこは免税にならない", "持ち帰る人の年齢を見ます。", "20歳未満の人は、酒類とたばこは免税になりません。", "20歳未満の場合は、酒類とたばこは免税になりません。少しでも同じです。"),
    F("oz28", 1, "kosui", "1オンスは約28ml", "小さじ5〜6杯くらいの量です。", "香水の1オンスは約28mlです。", "香水の免税範囲は2オンスで、1オンスは約28mlです。",
      ["香水の免税範囲の「1オンス」は約何ml？", "1オンスはおよそ何ml？", "香水2オンスの「1オンス」は約何ml？"], "約28ml", ["約5ml", "約10ml", "約50ml", "約100ml", "約280ml", "約15ml", "約20ml"]),
    F("cologne", 1, "kosui", "オーデコロン・オードトワレは香水に含まない", "香水2オンスの決まりの外です。", "香水の免税範囲（2オンス）に、オーデコロンとオードトワレは含まれません。", "香水の免税範囲は2オンスで、オーデコロン・オードトワレは含まれません。",
      ["香水の免税範囲「2オンス」に含まれないのは？", "香水の2オンスの決まりに入らないのは？", "税関の免税範囲で「香水」に含まれないものは？"], "オーデコロンとオードトワレ", ["びんに入った香水", "外国で買った香水", "小さなびんの香水", "箱に入った香水", "日本の店の香水"]),
    F("sigaro", 1, "tabako", "葉巻たばこだけなら50本", "紙巻たばこより少ない本数です。", "葉巻たばこだけなら50本まで免税です。", "たばこの免税範囲は、紙巻たばこのみ200本・加熱式たばこのみ個装等10個・葉巻たばこのみ50本・その他250gです。",
      ["葉巻たばこだけを持ち帰るとき、何本まで免税？", "葉巻たばこのみの免税範囲は？", "免税になる葉巻たばこの本数は（葉巻だけのとき）？"], "50本", ["10本", "20本", "100本", "200本", "400本", "30本", "40本"]),
    F("shijo", 1, "sonota", "海外市価は外国での通常の小売購入価格", "外国の店で買うときの値段です。", "「海外市価」とは、外国における通常の小売購入価格のことです。", "その他の品物の20万円は「海外市価」の合計額です。海外市価は、外国における通常の小売購入価格です。",
      ["免税範囲の「海外市価」とは？", "その他の品物の20万円は、どの値段で数える？", "「海外市価」の説明で正しいのは？"], "外国における通常の小売購入価格", ["日本の店で売っている値段", "工場で作ったときの値段", "空港の免税店の値段だけ", "人からもらった物は0円", "インターネットで調べた一番安い値段"]),
    // ---- むずかしい ----
    T("sake3just", 2, 0, "sake", ["ワイン3本（1本750ml）", "ウイスキー3本（1本700ml）", "日本酒3本（1本720ml）"], ADULT, "酒類3本ちょうどは免税", "3本「まで」です。", "酒類は3本（1本760mlのもの）まで免税です。3本ちょうども範囲内です。", "酒類の免税範囲は3本（1本760mlのもの）です。3本ちょうどは範囲内です。"),
    T("sake4", 2, 1, "sake", ["ワイン4本（1本750ml）", "ウイスキー4本（1本700ml）", "日本酒4本（1本720ml）"], ADULT, "酒類4本は範囲をこえる", "3本までです。", "酒類は3本（1本760mlのもの）までが免税です。", "酒類の免税範囲は3本です。4本は1本こえるので、税がかかります。"),
    T("heat12", 2, 1, "tabako", ["加熱式たばこ12個（個装等）だけ", "加熱式たばこ15個（個装等）だけ", "加熱式たばこ20個（個装等）だけ"], ADULT, "加熱式たばこは個装等10個まで", "加熱式たばこだけなら10個までです。", "加熱式たばこだけなら個装等10個まで免税です。", "加熱式たばこだけの場合、免税範囲は個装等10個です。それをこえるので税がかかります。"),
    T("sigar50", 2, 0, "tabako", ["葉巻たばこ50本だけ", "葉巻たばこ40本だけ", "葉巻たばこ30本だけ"], ADULT, "葉巻たばこ50本までは免税", "葉巻たばこだけなら50本までです。", "葉巻たばこだけなら50本まで免税です。", "葉巻たばこだけの場合、免税範囲は50本です。この本数なら範囲内です。"),
    T("child5", 2, 3, "sonota", ["大人が使う腕時計（3万円）", "大人が使うかばん（5万円）", "大人が使う服（4万円）"], ["4歳の子ども", "5歳の子ども", "3歳の子ども"], "6歳未満の子どもの分は、子ども本人が使う物だけ", "子どもが使う物かを見ます。", "6歳未満の子どもは、おもちゃなど本人が使う物でなければ免税になりません。", "6歳未満の子どもは、おもちゃなど明らかに本人が使う物以外は免税になりません。"),
    T("watch21", 2, 2, "sonota", ["1本21万円の腕時計", "1個20万5千円のバッグ", "1台22万円のカメラ"], ADULT, "1個で20万円をこえると全額に税", "ほかに何も買っていなくても同じです。", "1個で20万円をこえる品物は、その全額に税がかかります。", "1個で20万円をこえる品物は、20万円をこえた分だけでなく、全額に税がかかります。"),
    T("choco", 2, 0, "sonota", ["服20万円と、1個1,000円のチョコ9個", "かばん20万円と、1本5,000円のネクタイ2本", "時計20万円と、1個900円のお菓子10個"], ADULT, "1品目の合計1万円以下は原則免税", "1品目ごとの合計が1万円以下の物があります。", "1品目ごとの海外市価の合計額が1万円以下の物は、原則として免税です。", "1品目ごとの海外市価の合計額が1万円以下の物は、原則として免税です。ほかの品物は合計20万円ちょうどで範囲内です。"),
    F("heat10", 2, "tabako", "加熱式たばこだけなら個装等10個", "1箱は紙巻たばこ20本ぶんの量です。", "加熱式たばこだけなら個装等10個まで免税です。", "加熱式たばこのみの免税範囲は個装等10個です。1箱は紙巻たばこ20本に相当する量です。",
      ["加熱式たばこだけを持ち帰るとき、何個まで免税？", "加熱式たばこのみの免税範囲は？", "免税になる加熱式たばこの数は（加熱式だけのとき）？"], "個装等10個", ["個装等1個", "個装等5個", "個装等20個", "個装等50個", "個装等200個", "個装等2個", "個装等3個"]),
    F("h30", 2, "tabako", "たばこの日本製・外国製の区別は平成30年10月1日になくなった", "平成の終わりのころです。", "たばこの免税範囲は、平成30年10月1日から居住者・非居住者と日本製・外国製の区別がなくなりました。", "平成30年（2018年）10月1日から、たばこの免税範囲は居住者と非居住者、日本製と外国製の区別がなくなりました。",
      ["たばこの免税範囲で、日本製と外国製の区別がなくなったのはいつから？", "たばこの免税範囲で、居住者と非居住者の区別がなくなったのはいつから？", "居住者・非居住者でたばこの免税範囲が同じになったのは？"], "平成30年10月1日", ["平成元年4月1日", "平成20年4月1日", "令和2年4月1日", "令和5年10月1日", "令和7年4月1日"]),
    F("gassan", 2, "sonota", "携帯品と別送品は合算する", "あとから送った荷物も数えます。", "携帯品と別送品の両方がある場合は、両方を合算します。", "携帯品と別送品の両方がある場合には、両方を合算して免税範囲を見ます。",
      ["手荷物（携帯品）と、あとから送る荷物（別送品）がある。免税範囲は？", "別送品があるとき、免税範囲の数え方は？", "携帯品と別送品の両方があるときの免税範囲の見方は？"], "両方を合算して見る", ["別送品は数えない", "それぞれに20万円ずつある", "別送品はいつでも全部免税", "携帯品は数えない", "別送品だけに税がかかる"]),
    F("sonota20", 2, "sonota", "その他の品物は合計20万円まで", "海外市価の合計額です。", "その他の品物は、海外市価の合計額20万円まで免税です。", "その他の品物の免税範囲は、海外市価の合計額20万円です。",
      ["その他の品物の免税範囲は、海外市価の合計額でいくら？", "酒・たばこ・香水以外のおみやげは、合計いくらまで免税？", "その他の品物の免税範囲は？"], "20万円", ["1万円", "5万円", "10万円", "30万円", "50万円", "100万円"]),
    F("tabako250", 2, "tabako", "その他のたばこは250g", "本数でなく重さで見ます。", "たばこの免税範囲で「その他の場合」は250gです。", "たばこの免税範囲は、紙巻たばこのみ200本・加熱式たばこのみ個装等10個・葉巻たばこのみ50本・その他の場合250gです。",
      ["たばこの免税範囲で「その他の場合」はどれだけ？", "紙巻・加熱式・葉巻のどれか1つだけではないとき、たばこの免税範囲は？", "たばこの免税範囲「その他の場合」の量は？"], "250g", ["50g", "100g", "500g", "1kg", "200本", "150g", "750g"]),
  ];
  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const kindsOf = (lv) => KINDS.filter((k) => k.lv === lv).map((k) => k.id);

  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end

  // 1問を作る。tag は「種類|種」（例 "w30g|2026-11-18:d0"）。同じ tag ならいつも同じ問題
  function make(tag) {
    const [kind] = String(tag).split("|"), k = BY[kind];
    if (!k) return null;
    freshNow = freshTag(tag, FRESH_FROM);
    const p = k.make(rng(seedOf(tag)), k.lv); freshNow = false;
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, key: k.key, why: k.why, grp: k.grp, gwhy: k.grp ? GRP_WHY[k.grp] : "", src: k.src.map((s) => SRC[s]), ...p };
  }
  const keyOf = (P) => `${P.kind}:${P.q}:${P.opts.slice().sort().join("/")}`;

  // part:hardPick:begin（shared-workflows の template/parts/data/hardPick.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function hardPick(date, pool, extra, n) { const ord = (a) => a.slice().sort((x, y) => seedOf("hard-order:" + x) - seedOf("hard-order:" + y)), p = ord(pool), e = ord(extra || []); while (p.length < 2 * n && e.length) p.push(e.shift()); const s = (Math.floor(Date.parse(date) / 864e5) * n) % p.length; return Array.from({ length: Math.min(n, p.length) }, (_, i) => p[(s + i) % p.length]); }
  // part:hardPick:end
  // 2027-01-02 から上級の種類は前の日と重ならないよう回して選ぶ（上級が前の日と同じ種類 63%。5種類から3つをでたらめに選ぶと6割重なる）。
  // 足りない種類は「ふつう」から足す。今日のむずかしい1問は上級の3種類のほかから選ぶ。過去の日の問題は変えない
  const HARD_ROT_FROM = "2027-01-02";
  const hardWin = (date) => hardPick(date, kindsOf(2), kindsOf(1), 3);
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0), 2), n = pickN(R, kindsOf(1), 2), h = pickN(R, date >= HARD_ROT_FROM ? kindsOf(2).filter((x) => !hardWin(date).includes(x)) : kindsOf(2), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  function hardTags(date) {
    if (date >= HARD_ROT_FROM) return hardWin(date).map((id, i) => `${id}|${date}:h${i}`);
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2).filter((x) => x !== dh), 3);
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }

  const MZI = { KINDS, BY, GROUPS, GRP_WHY, LV, SRC, LEVELS, RANGE, ORGS: LEVELS, MEDIA, stageOf, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = MZI; else root.MZI = MZI;
})(typeof self !== "undefined" ? self : this);
