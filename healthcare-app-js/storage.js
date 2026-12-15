/**
 * ============================================================================
 * データ保存・サンプル生成・JSON/CSV エクスポート/インポート (storage.js)
 * ============================================================================
 * 外部APIを使用せず、ブラウザの localStorage のみで完結して動作します。
 * 文字コード：UTF-8（BOMなし）
 * ============================================================================
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "healthcare_balance_app_v1";

  /**
   * YYYY-MM-DD 形式でローカル日付を取得する
   */
  function formatDateYMD(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  /**
   * 指定日数だけ前後の日付文字列(YYYY-MM-DD)を返す
   */
  function shiftDate(baseYmd, deltaDays) {
    const parts = baseYmd.split("-").map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setDate(d.getDate() + deltaDays);
    return formatDateYMD(d);
  }

  /**
   * サンプル料理用の軽量SVGプレビュー画像を DataURL として生成する
   */
  function createSampleFoodImage(title, bgStart, bgEnd, emojiText) {
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180" viewBox="0 0 240 180">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0%" stop-color="${bgStart}"/><stop offset="100%" stop-color="${bgEnd}"/>` +
      `</linearGradient></defs>` +
      `<rect width="240" height="180" rx="14" fill="url(#g)"/>` +
      `<circle cx="120" cy="82" r="46" fill="rgba(255,255,255,0.86)"/>` +
      `<text x="120" y="92" font-size="34" text-anchor="middle" font-family="sans-serif">${emojiText}</text>` +
      `<text x="120" y="154" font-size="14" font-weight="bold" fill="#ffffff" text-anchor="middle" font-family="sans-serif">${title}</text>` +
      `</svg>`;
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  /**
   * 初期状態・サンプルデータ一式を生成する（今日を基準に日・週・月・年すべて確認可能）
   */
  function createSampleState() {
    const today = formatDateYMD(new Date());
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;

    const meals = [
      // 今日の記録（写真プレビュー付き）
      {
        id: "m_today_1",
        date: today,
        mealType: "朝食",
        name: "トースト＋目玉焼き＋無糖ヨーグルト",
        calories: 450,
        salt: 1.4,
        fat: 16.2,
        carbs: 54.0,
        memo: "野菜ジュースも少し追加",
        photo: createSampleFoodImage("朝ごはん", "#f59e0b", "#d97706", "🍳")
      },
      {
        id: "m_today_2",
        date: today,
        mealType: "昼食",
        name: "焼き鮭定食（ご飯・味噌汁・小鉢）",
        calories: 610,
        salt: 3.1,
        fat: 15.0,
        carbs: 76.0,
        memo: "味噌汁の具を多めに",
        photo: createSampleFoodImage("焼き鮭定食", "#c86d85", "#e08a6d", "🐟")
      },
      {
        id: "m_today_3",
        date: today,
        mealType: "間食",
        name: "素焼きミックスナッツ（25g）",
        calories: 160,
        salt: 0.0,
        fat: 14.0,
        carbs: 4.2,
        memo: "無塩タイプ",
        photo: ""
      },
      // 直近1週間分のサンプル
      {
        id: "m_d1_1", date: shiftDate(today, -1), mealType: "朝食",
        name: "納豆ご飯＋めかぶ＋味噌汁", calories: 415, salt: 2.8, fat: 8.0, carbs: 64.0, memo: "", photo: ""
      },
      {
        id: "m_d1_2", date: shiftDate(today, -1), mealType: "昼食",
        name: "豚の生姜焼き定食", calories: 760, salt: 3.4, fat: 26.0, carbs: 88.0, memo: "", photo: ""
      },
      {
        id: "m_d1_3", date: shiftDate(today, -1), mealType: "夕食",
        name: "お刺身盛り合わせ＋ご飯＋冷奴", calories: 530, salt: 2.5, fat: 11.0, carbs: 58.0, memo: "", photo: ""
      },
      {
        id: "m_d2_1", date: shiftDate(today, -2), mealType: "朝食",
        name: "おにぎり（鮭）＋具だくさん味噌汁", calories: 350, salt: 2.6, fat: 4.5, carbs: 55.0, memo: "", photo: ""
      },
      {
        id: "m_d2_2", date: shiftDate(today, -2), mealType: "昼食",
        name: "醤油ラーメン（スープ半分残し）", calories: 580, salt: 4.4, fat: 16.0, carbs: 82.0, memo: "塩分対策でスープ残し", photo: ""
      },
      {
        id: "m_d2_3", date: shiftDate(today, -2), mealType: "夕食",
        name: "蒸し鶏・サラダチキン＋海藻サラダ＋ご飯", calories: 490, salt: 2.2, fat: 7.0, carbs: 64.0, memo: "", photo: ""
      },
      {
        id: "m_d3_1", date: shiftDate(today, -3), mealType: "昼食",
        name: "カレーライス（標準）＋サラダ", calories: 875, salt: 3.8, fat: 28.5, carbs: 121.0, memo: "", photo: ""
      },
      {
        id: "m_d3_2", date: shiftDate(today, -3), mealType: "夕食",
        name: "さばの味噌煮定食", calories: 670, salt: 3.3, fat: 22.0, carbs: 76.0, memo: "", photo: ""
      },
      {
        id: "m_d4_1", date: shiftDate(today, -4), mealType: "昼食",
        name: "牛丼（並盛）＋味噌汁", calories: 715, salt: 4.1, fat: 22.8, carbs: 93.0, memo: "", photo: ""
      },
      {
        id: "m_d4_2", date: shiftDate(today, -4), mealType: "夕食",
        name: "豆腐ハンバーグ和食セット", calories: 540, salt: 2.4, fat: 15.0, carbs: 67.0, memo: "", photo: ""
      },
      {
        id: "m_d5_1", date: shiftDate(today, -5), mealType: "昼食",
        name: "鶏の唐揚げ定食", calories: 860, salt: 3.6, fat: 34.0, carbs: 92.0, memo: "", photo: ""
      },
      {
        id: "m_d5_2", date: shiftDate(today, -5), mealType: "夕食",
        name: "きつねうどん＋お浸し", calories: 505, salt: 4.9, fat: 10.5, carbs: 72.5, memo: "", photo: ""
      },
      {
        id: "m_d6_1", date: shiftDate(today, -6), mealType: "昼食",
        name: "ミートソースパスタ＋サラダ", calories: 785, salt: 3.7, fat: 25.5, carbs: 103.0, memo: "", photo: ""
      },
      {
        id: "m_d6_2", date: shiftDate(today, -6), mealType: "夕食",
        name: "焼き鮭定食（ご飯少なめ）", calories: 510, salt: 3.0, fat: 14.0, carbs: 56.0, memo: "", photo: ""
      }
    ];

    const exercises = [
      {
        id: "e_today_1",
        date: today,
        presetId: "walk_fast",
        name: "早歩き・パワーウォーキング",
        minutes: 30,
        intensity: "normal",
        calories: 147,
        memo: "通勤・買い物ついでに歩く"
      },
      {
        id: "e_d1_1", date: shiftDate(today, -1), presetId: "strength_body",
        name: "筋トレ（自重・スクワット等）", minutes: 20, intensity: "normal", calories: 102, memo: ""
      },
      {
        id: "e_d1_2", date: shiftDate(today, -1), presetId: "walk_normal",
        name: "ウォーキング（通常の速さ）", minutes: 35, intensity: "normal", calories: 140, memo: ""
      },
      {
        id: "e_d2_1", date: shiftDate(today, -2), presetId: "jogging",
        name: "ジョギング・軽いランニング", minutes: 25, intensity: "normal", calories: 200, memo: ""
      },
      {
        id: "e_d3_1", date: shiftDate(today, -3), presetId: "cycling",
        name: "サイクリング（平地・普通）", minutes: 40, intensity: "normal", calories: 252, memo: ""
      },
      {
        id: "e_d4_1", date: shiftDate(today, -4), presetId: "yoga_stretch",
        name: "ストレッチ・ヨガ・ピラティス", minutes: 30, intensity: "light", calories: 73, memo: ""
      },
      {
        id: "e_d5_1", date: shiftDate(today, -5), presetId: "walk_fast",
        name: "早歩き・パワーウォーキング", minutes: 45, intensity: "normal", calories: 220, memo: ""
      },
      {
        id: "e_d6_1", date: shiftDate(today, -6), presetId: "stairs",
        name: "階段昇降・踏み台昇降", minutes: 20, intensity: "hard", calories: 179, memo: ""
      }
    ];

    // 「年」タブでもグラフが見やすいよう、過去の月（今年1月〜先月）に月代表サンプルを1件ずつ配置
    for (let m = 1; m < currentMonth; m++) {
      const mStr = String(m).padStart(2, "0");
      const sampleDate = `${currentYear}-${mStr}-15`;
      meals.push({
        id: `m_year_${m}`,
        date: sampleDate,
        mealType: "昼食",
        name: `${m}月サンプル記録（定食）`,
        calories: 1720 + (m % 3) * 140,
        salt: 6.4 + (m % 2) * 0.8,
        fat: 52 + (m % 4) * 5,
        carbs: 230 + (m % 3) * 18,
        memo: "年間推移用サンプルデータ",
        photo: ""
      });
      exercises.push({
        id: `e_year_${m}`,
        date: sampleDate,
        presetId: "walk_fast",
        name: `${m}月サンプル運動`,
        minutes: 35 + (m % 3) * 10,
        intensity: "normal",
        calories: 190 + (m % 4) * 35,
        memo: "年間推移用サンプルデータ"
      });
    }

    return {
      version: 1,
      meals: meals,
      exercises: exercises,
      profile: {
        gender: "female",
        age: 35,
        heightCm: 162,
        weightKg: 60.0,
        activityLevel: "normal"
      },
      goalPlan: {
        mode: "A", // "A": 理想体重・BMI目安, "B": 目標体型プラン
        goalType: "tone_up",
        targetWeightKg: 56.0,
        weeks: 12,
        applyToDashboard: true
      }
    };
  }

  /**
   * データの読み込み（初回はサンプルデータを自動保存して返す）
   */
  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const initial = createSampleState();
        saveState(initial);
        return initial;
      }
      const parsed = JSON.parse(raw);
      return normalizeState(parsed);
    } catch (e) {
      const fallback = createSampleState();
      return fallback;
    }
  }

  /**
   * 構造を安全に正規化する
   */
  function normalizeState(raw) {
    const base = createSampleState();
    if (!raw || typeof raw !== "object") return base;
    return {
      version: 1,
      meals: Array.isArray(raw.meals) ? raw.meals : [],
      exercises: Array.isArray(raw.exercises) ? raw.exercises : [],
      profile: Object.assign({}, base.profile, raw.profile || {}),
      goalPlan: Object.assign({}, base.goalPlan, raw.goalPlan || {})
    };
  }

  /**
   * localStorage へ保存する
   */
  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return { ok: true };
    } catch (e) {
      return {
        ok: false,
        error: "保存容量の上限に達しました。古い写真データを削除するか、JSONエクスポートで退避してください。"
      };
    }
  }

  /**
   * 空の初期状態を作る
   */
  function createEmptyState() {
    const base = createSampleState();
    return {
      version: 1,
      meals: [],
      exercises: [],
      profile: base.profile,
      goalPlan: base.goalPlan
    };
  }

  /**
   * CSV セルを安全にエスケープする
   */
  function csvCell(val) {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  /**
   * 食事・運動データを統合CSV（UTF-8 BOM付き）文字列に変換する
   */
  function exportToCsv(state) {
    const headers = [
      "記録種別", "日付", "区分_強度", "名称", "時間_分",
      "カロリー_kcal", "塩分_g", "油_脂質_g", "糖_糖質_g", "メモ"
    ];
    const rows = [headers.map(csvCell).join(",")];

    (state.meals || []).forEach(function (m) {
      rows.push([
        "食事",
        m.date,
        m.mealType || "",
        m.name || "",
        "",
        Number(m.calories || 0),
        Number(m.salt || 0),
        Number(m.fat || 0),
        Number(m.carbs || 0),
        m.memo || ""
      ].map(csvCell).join(","));
    });

    (state.exercises || []).forEach(function (ex) {
      rows.push([
        "運動",
        ex.date,
        ex.intensity || "normal",
        ex.name || "",
        Number(ex.minutes || 0),
        Number(ex.calories || 0),
        "",
        "",
        "",
        ex.memo || ""
      ].map(csvCell).join(","));
    });

    return "\uFEFF" + rows.join("\r\n");
  }

  /**
   * RFC4180準拠のシンプルなCSVパーサー
   */
  function parseCsvText(text) {
    const clean = text.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(cell);
          cell = "";
        } else if (ch === "\r" && next === "\n") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
          i++;
        } else if (ch === "\n") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += ch;
        }
      }
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    return rows.filter(function (r) {
      return r.some(function (c) { return c.trim() !== ""; });
    });
  }

  /**
   * CSV文字列から食事・運動レコードを抽出する
   */
  function importFromCsv(csvText) {
    const rows = parseCsvText(csvText);
    if (rows.length < 2) {
      throw new Error("CSVにデータ行が見つかりません。");
    }
    const meals = [];
    const exercises = [];

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const kind = (r[0] || "").trim();
      const date = (r[1] || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

      if (kind === "食事") {
        meals.push({
          id: "m_imp_" + Date.now() + "_" + i,
          date: date,
          mealType: (r[2] || "昼食").trim(),
          name: (r[3] || "食事記録").trim(),
          calories: Math.max(0, Number(r[5]) || 0),
          salt: Math.max(0, Number(r[6]) || 0),
          fat: Math.max(0, Number(r[7]) || 0),
          carbs: Math.max(0, Number(r[8]) || 0),
          memo: (r[9] || "").trim(),
          photo: ""
        });
      } else if (kind === "運動") {
        exercises.push({
          id: "e_imp_" + Date.now() + "_" + i,
          date: date,
          presetId: "custom",
          intensity: (r[2] || "normal").trim(),
          name: (r[3] || "運動記録").trim(),
          minutes: Math.max(1, Number(r[4]) || 30),
          calories: Math.max(0, Number(r[5]) || 0),
          memo: (r[9] || "").trim()
        });
      }
    }

    return { meals: meals, exercises: exercises };
  }

  /**
   * ファイルダウンロードを実行する
   */
  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  global.HealthcareStorage = {
    STORAGE_KEY: STORAGE_KEY,
    formatDateYMD: formatDateYMD,
    shiftDate: shiftDate,
    loadState: loadState,
    saveState: saveState,
    normalizeState: normalizeState,
    createSampleState: createSampleState,
    createEmptyState: createEmptyState,
    exportToCsv: exportToCsv,
    importFromCsv: importFromCsv,
    downloadTextFile: downloadTextFile
  };
})(window);
