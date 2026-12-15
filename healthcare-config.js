/**
 * ============================================================================
 * 食事・運動 バランスチェック 設定ファイル (healthcare-config.js)
 * ============================================================================
 * 【サクラエディタでの編集ガイド】
 * ・文字コード：UTF-8（BOMなし） / 改行コード：CRLF で保存してください。
 * ・このファイルを編集してブラウザを再読み込み（F5）すると、
 *   料理プリセットや運動種目、基準値などがそのまま反映されます。
 * ・コンマ（,）やクォート（"）の消し忘れにご注意ください。
 * ============================================================================
 */
window.HEALTHCARE_CONFIG = {
  // アプリタイトル・表示テキスト
  appTitle: "食事・運動 バランスチェック",
  appSubtitle: "ローカル完結・毎日の栄養と消費カロリーをわかりやすく管理",

  // --------------------------------------------------------------------------
  // 1. 料理プリセット一覧（選択するだけでカロリー・塩分・脂質・糖質を入力）
  //    calories: カロリー(kcal), salt: 塩分(g), fat: 油[脂質](g), carbs: 糖[糖質](g)
  // --------------------------------------------------------------------------
  mealPresets: [
    // --- 定食・和食 ---
    { id: "teishoku_salmon", category: "定食・和食", name: "焼き鮭定食（ご飯・味噌汁・小鉢）", calories: 580, salt: 3.1, fat: 14.5, carbs: 74.0 },
    { id: "teishoku_shogayaki", category: "定食・和食", name: "豚の生姜焼き定食", calories: 760, salt: 3.4, fat: 26.0, carbs: 88.0 },
    { id: "teishoku_karaage", category: "定食・和食", name: "鶏の唐揚げ定食", calories: 860, salt: 3.6, fat: 34.0, carbs: 92.0 },
    { id: "teishoku_saba", category: "定食・和食", name: "さばの味噌煮定食", calories: 670, salt: 3.3, fat: 22.0, carbs: 76.0 },
    { id: "teishoku_tofu", category: "定食・和食", name: "豆腐ハンバーグ和食セット", calories: 520, salt: 2.3, fat: 14.0, carbs: 66.0 },

    // --- 主食・丼・麺 ---
    { id: "rice_medium", category: "主食・丼・麺", name: "白ご飯（普通盛り 150g）", calories: 234, salt: 0.0, fat: 0.5, carbs: 53.4 },
    { id: "onigiri_salmon", category: "主食・丼・麺", name: "おにぎり（鮭）1個", calories: 185, salt: 1.1, fat: 1.5, carbs: 38.0 },
    { id: "gyudon", category: "主食・丼・麺", name: "牛丼（並盛）", calories: 650, salt: 2.8, fat: 21.0, carbs: 86.0 },
    { id: "oyakodon", category: "主食・丼・麺", name: "親子丼", calories: 620, salt: 3.0, fat: 15.0, carbs: 84.0 },
    { id: "curry_rice", category: "主食・丼・麺", name: "カレーライス（標準）", calories: 780, salt: 3.2, fat: 24.0, carbs: 112.0 },
    { id: "ramen_shoyu", category: "主食・丼・麺", name: "醤油ラーメン（スープ飲み干し）", calories: 640, salt: 6.2, fat: 18.0, carbs: 84.0 },
    { id: "udon_kitsune", category: "主食・丼・麺", name: "きつねうどん", calories: 420, salt: 4.5, fat: 6.5, carbs: 68.0 },
    { id: "pasta_meat", category: "主食・丼・麺", name: "ミートソースパスタ", calories: 690, salt: 2.9, fat: 21.0, carbs: 94.0 },

    // --- 肉・魚のおかず（単品） ---
    { id: "chicken_salad", category: "肉・魚のおかず", name: "蒸し鶏・サラダチキン（1パック）", calories: 125, salt: 1.4, fat: 1.8, carbs: 1.2 },
    { id: "steak_beef", category: "肉・魚のおかず", name: "牛ステーキ（150g）", calories: 420, salt: 1.6, fat: 28.0, carbs: 2.0 },
    { id: "sashimi_mix", category: "肉・魚のおかず", name: "お刺身盛り合わせ（1人前）", calories: 210, salt: 1.8, fat: 6.5, carbs: 2.5 },
    { id: "hamburg", category: "肉・魚のおかず", name: "デミグラスハンバーグ（単品）", calories: 430, salt: 2.4, fat: 27.0, carbs: 19.0 },

    // --- 軽食・パン・サラダ ---
    { id: "toast_egg", category: "軽食・パン・サラダ", name: "トースト＋目玉焼き＋コーヒー", calories: 340, salt: 1.3, fat: 13.5, carbs: 38.0 },
    { id: "sandwich_mix", category: "軽食・パン・サラダ", name: "ミックスサンドイッチ", calories: 380, salt: 1.9, fat: 16.0, carbs: 42.0 },
    { id: "green_salad", category: "軽食・パン・サラダ", name: "海藻と蒸し野菜のサラダ", calories: 95, salt: 0.8, fat: 4.5, carbs: 9.0 },
    { id: "natto_rice", category: "軽食・パン・サラダ", name: "納豆ご飯＋めかぶ", calories: 350, salt: 1.4, fat: 6.2, carbs: 57.0 },

    // --- 汁物・副菜 ---
    { id: "miso_soup", category: "汁物・副菜", name: "具だくさん味噌汁", calories: 65, salt: 1.5, fat: 1.8, carbs: 7.2 },
    { id: "tonjiru", category: "汁物・副菜", name: "豚汁（1杯）", calories: 145, salt: 1.8, fat: 6.8, carbs: 11.5 },
    { id: "hiyayakko", category: "汁物・副菜", name: "冷奴・お浸し小鉢", calories: 85, salt: 0.7, fat: 4.0, carbs: 4.5 },

    // --- 間食・飲み物 ---
    { id: "yogurt_fruit", category: "間食・飲み物", name: "無糖ヨーグルト＋フルーツ", calories: 140, salt: 0.1, fat: 3.2, carbs: 19.5 },
    { id: "nuts_25g", category: "間食・飲み物", name: "素焼きミックスナッツ（25g）", calories: 160, salt: 0.0, fat: 14.0, carbs: 4.2 },
    { id: "cake_short", category: "間食・飲み物", name: "ショートケーキ・菓子パン", calories: 360, salt: 0.4, fat: 18.0, carbs: 44.0 },
    { id: "cafe_latte", category: "間食・飲み物", name: "カフェラテ（無糖・Mサイズ）", calories: 110, salt: 0.2, fat: 6.0, carbs: 8.5 }
  ],

  // --------------------------------------------------------------------------
  // 2. 運動種目プリセット一覧（METs値ベースで体重・時間・強度から消費計算）
  // --------------------------------------------------------------------------
  exercisePresets: [
    { id: "walk_normal", name: "ウォーキング（通常の速さ）", mets: 3.5, category: "有酸素" },
    { id: "walk_fast", name: "早歩き・パワーウォーキング", mets: 4.3, category: "有酸素" },
    { id: "jogging", name: "ジョギング・軽いランニング", mets: 7.0, category: "有酸素" },
    { id: "cycling", name: "サイクリング（平地・普通）", mets: 5.5, category: "有酸素" },
    { id: "swimming", name: "水泳・水中ウォーキング", mets: 6.0, category: "有酸素" },
    { id: "strength_body", name: "筋トレ（自重・スクワット等）", mets: 4.5, category: "筋力" },
    { id: "strength_gym", name: "筋トレ（ウェイト・ジム）", mets: 6.0, category: "筋力" },
    { id: "yoga_stretch", name: "ストレッチ・ヨガ・ピラティス", mets: 2.5, category: "柔軟・回復" },
    { id: "stairs", name: "階段昇降・踏み台昇降", mets: 6.5, category: "有酸素" },
    { id: "housework", name: "掃除・家事・庭仕事", mets: 3.3, category: "生活活動" },
    { id: "sports_other", name: "スポーツ全般（卓球・テニス等）", mets: 5.5, category: "スポーツ" }
  ],

  // 運動強度の補正係数
  intensityOptions: [
    { id: "light", label: "軽め（息が弾まない程度）", factor: 0.85 },
    { id: "normal", label: "ふつう（少し汗ばむ程度）", factor: 1.00 },
    { id: "hard", label: "きつめ（しっかり息が上がる）", factor: 1.20 }
  ],

  // --------------------------------------------------------------------------
  // 3. デフォルトの栄養バランス基準値（体型プランB未設定時の標準値）
  //    脂質比率：総カロリーの20〜30%、糖質比率：50〜65% を基準に算出
  // --------------------------------------------------------------------------
  defaultTargets: {
    calories: 2000,   // kcal / 日
    saltMax: 7.0,     // g / 日（男女平均的な減塩推奨ライン）
    fatMin: 44,       // g / 日（20%）
    fatMax: 67,       // g / 日（30%）
    carbsMin: 220,    // g / 日（約45〜50%）
    carbsMax: 300,    // g / 日（約60%）
    exerciseCalories: 250 // 1日の目標運動消費カロリー(kcal)
  },

  // --------------------------------------------------------------------------
  // 4. 体型サポートB（目標体型プラン）の設定係数
  // --------------------------------------------------------------------------
  goalPlans: {
    lose_weight: {
      label: "減量（脂肪を落とす）",
      description: "摂取エネルギーを控えめにしつつ、有酸素運動と筋トレを組み合わせて無理なく体重を落とします。",
      calorieDelta: -350,      // 維持カロリーからの調整(kcal/日)
      fatRatio: 0.23,          // 脂質の目安割合
      carbsRatio: 0.48,        // 糖質の目安割合
      exerciseTargetKcal: 300, // 1日の目標運動消費
      exerciseMenuExample: "早歩き30分 ＋ 自重筋トレ15分（目安：約250〜320kcal消費）"
    },
    tone_up: {
      label: "引き締め（体脂肪減・体型キープ）",
      description: "食事の質（塩分・脂質・糖質の偏り）を整えながら、筋肉を維持して引き締まった体型を目指します。",
      calorieDelta: -150,
      fatRatio: 0.25,
      carbsRatio: 0.50,
      exerciseTargetKcal: 260,
      exerciseMenuExample: "筋トレ20分 ＋ ウォーキング25分（目安：約230〜280kcal消費）"
    },
    muscle_gain: {
      label: "筋力アップ（筋肉を増やす）",
      description: "極端なカロリー不足を避け、糖質と良質なたんぱく質を十分に摂りながらレジスタンス運動を行います。",
      calorieDelta: 200,
      fatRatio: 0.25,
      carbsRatio: 0.53,
      exerciseTargetKcal: 280,
      exerciseMenuExample: "ウェイト/自重筋トレ30〜40分 ＋ 軽い有酸素15分"
    },
    maintain: {
      label: "健康維持（現状キープ）",
      description: "摂取と消費のバランスを取り、減塩と適度な身体活動で体調と適正体重を維持します。",
      calorieDelta: 0,
      fatRatio: 0.25,
      carbsRatio: 0.55,
      exerciseTargetKcal: 220,
      exerciseMenuExample: "ウォーキング30分 または 家事・階段昇降を組み合わせた活動"
    }
  }
};
