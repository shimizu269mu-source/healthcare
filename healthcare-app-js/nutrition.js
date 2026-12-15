/**
 * ============================================================================
 * 栄養計算・運動消費計算・体型サポート(A/B)・アドバイス生成 (nutrition.js)
 * ============================================================================
 * 文字コード：UTF-8（BOMなし）
 * ============================================================================
 */
(function (global) {
  "use strict";

  const CFG = global.HEALTHCARE_CONFIG;
  const ST = global.HealthcareStorage;

  /**
   * 基礎代謝(BMR)を Mifflin-St Jeor 式で推定する
   */
  function calcBmr(profile) {
    const w = Math.max(30, Number(profile.weightKg) || 60);
    const h = Math.max(100, Number(profile.heightCm) || 165);
    const age = Math.max(10, Number(profile.age) || 35);
    const base = 10 * w + 6.25 * h - 5 * age;
    if (profile.gender === "male") return Math.round(base + 5);
    if (profile.gender === "female") return Math.round(base - 161);
    return Math.round(base - 78);
  }

  /**
   * 活動レベル係数から推定1日消費エネルギー(TDEE)を算出する
   */
  function getActivityFactor(level) {
    if (level === "low") return 1.35;
    if (level === "high") return 1.725;
    return 1.52; // normal
  }

  /**
   * 体型サポートA：BMI・理想体重・年齢別目安を計算する
   */
  function calcBodySupportA(profile) {
    const hCm = Math.max(100, Number(profile.heightCm) || 162);
    const hM = hCm / 100;
    const wKg = Math.max(25, Number(profile.weightKg) || 60);
    const age = Math.max(10, Number(profile.age) || 35);

    const bmi = Number((wKg / (hM * hM)).toFixed(1));
    const standardWeight = Number((hM * hM * 22).toFixed(1));
    const beautyWeight = Number((hM * hM * 20).toFixed(1));
    const cinderellaWeight = Number((hM * hM * 18.5).toFixed(1));
    const healthyMin = Number((hM * hM * 18.5).toFixed(1));
    const healthyMax = Number((hM * hM * 24.9).toFixed(1));

    // 厚生労働省「日本人の食事摂取基準」の目標BMIレンジ目安
    let ageTargetBmiRange = "18.5〜24.9";
    if (age >= 50 && age < 65) ageTargetBmiRange = "20.0〜24.9";
    if (age >= 65) ageTargetBmiRange = "21.5〜24.9";

    let bmiCategory = "普通体重";
    let bmiStatus = "ok";
    if (bmi < 18.5) {
      bmiCategory = "低体重（やせ型）";
      bmiStatus = "info";
    } else if (bmi >= 25.0 && bmi < 30.0) {
      bmiCategory = "肥満（1度）";
      bmiStatus = "warn";
    } else if (bmi >= 30.0) {
      bmiCategory = "肥満（2度以上）";
      bmiStatus = "danger";
    }

    const bmr = calcBmr(profile);
    const maintenanceKcal = Math.round(bmr * getActivityFactor(profile.activityLevel));
    const diffToStandard = Number((wKg - standardWeight).toFixed(1));

    return {
      bmi: bmi,
      bmiCategory: bmiCategory,
      bmiStatus: bmiStatus,
      standardWeight: standardWeight,
      beautyWeight: beautyWeight,
      cinderellaWeight: cinderellaWeight,
      healthyMin: healthyMin,
      healthyMax: healthyMax,
      ageTargetBmiRange: ageTargetBmiRange,
      bmr: bmr,
      maintenanceKcal: maintenanceKcal,
      diffToStandard: diffToStandard
    };
  }

  /**
   * 体型サポートB：目標体型プランから1日の食事・運動目安を計算する
   */
  function calcBodySupportB(profile, goalPlan) {
    const supportA = calcBodySupportA(profile);
    const planDef = CFG.goalPlans[goalPlan.goalType] || CFG.goalPlans.maintain;

    const currentW = Math.max(25, Number(profile.weightKg) || 60);
    const targetW = Math.max(30, Number(goalPlan.targetWeightKg) || supportA.standardWeight);
    const weeks = Math.max(2, Number(goalPlan.weeks) || 12);

    const diffKg = Number((targetW - currentW).toFixed(1));
    // 1kgの脂肪 ≒ 約7200kcal として、目標体重からの日割り調整幅も参考算出（安全上限あり）
    const rawDailyDelta = Math.round((diffKg * 7200) / (weeks * 7));
    const safeDelta = Math.max(-650, Math.min(450, Math.round((rawDailyDelta + planDef.calorieDelta) / 2)));

    const targetCalories = Math.max(1200, supportA.maintenanceKcal + safeDelta);
    const fatGrams = Math.round((targetCalories * planDef.fatRatio) / 9);
    const carbsGrams = Math.round((targetCalories * planDef.carbsRatio) / 4);
    const saltMax = profile.gender === "male" ? 7.5 : 6.5;

    let paceWarning = "";
    const monthlyChange = Math.abs(diffKg) / (weeks / 4);
    if (diffKg < 0 && monthlyChange > currentW * 0.05) {
      paceWarning = "1ヶ月あたり体重の5%を超える減量ペースは体調を崩しやすいため、期間を長めに設定するのがおすすめです。";
    }

    return {
      planLabel: planDef.label,
      description: planDef.description,
      currentWeight: currentW,
      targetWeight: targetW,
      diffKg: diffKg,
      weeks: weeks,
      maintenanceKcal: supportA.maintenanceKcal,
      targetCalories: targetCalories,
      saltMax: saltMax,
      fatMin: Math.round(fatGrams * 0.8),
      fatMax: Math.round(fatGrams * 1.15),
      carbsMin: Math.round(carbsGrams * 0.85),
      carbsMax: Math.round(carbsGrams * 1.15),
      exerciseTargetKcal: planDef.exerciseTargetKcal,
      exerciseMenuExample: planDef.exerciseMenuExample,
      paceWarning: paceWarning
    };
  }

  /**
   * 現在有効な1日の目標基準値を取得する
   */
  function getActiveDailyTargets(state) {
    const def = CFG.defaultTargets;
    if (state && state.goalPlan && state.goalPlan.applyToDashboard) {
      const planB = calcBodySupportB(state.profile, state.goalPlan);
      return {
        calories: planB.targetCalories,
        saltMax: planB.saltMax,
        fatMin: planB.fatMin,
        fatMax: planB.fatMax,
        carbsMin: planB.carbsMin,
        carbsMax: planB.carbsMax,
        exerciseCalories: planB.exerciseTargetKcal,
        sourceLabel: `目標プランB（${planB.planLabel}）連動`
      };
    }
    return Object.assign({}, def, { sourceLabel: "標準基準値" });
  }

  /**
   * 運動消費カロリーを METs から自動計算する
   * 式：METs × 体重(kg) × 時間(h) × 1.05 × 強度補正
   */
  function calcExerciseCalories(presetId, minutes, intensityId, weightKg) {
    const preset = (CFG.exercisePresets || []).find(function (p) { return p.id === presetId; });
    const mets = preset ? preset.mets : 4.0;
    const inten = (CFG.intensityOptions || []).find(function (o) { return o.id === intensityId; });
    const factor = inten ? inten.factor : 1.0;
    const w = Math.max(30, Number(weightKg) || 60);
    const hours = Math.max(0, Number(minutes) || 0) / 60;
    return Math.round(mets * w * hours * 1.05 * factor);
  }

  /**
   * 選択日1日の食事・運動サマリーを集計する
   */
  function summarizeDay(state, targetDate) {
    const meals = (state.meals || []).filter(function (m) { return m.date === targetDate; });
    const exercises = (state.exercises || []).filter(function (e) { return e.date === targetDate; });

    const mealTotals = meals.reduce(function (acc, m) {
      acc.calories += Number(m.calories) || 0;
      acc.salt += Number(m.salt) || 0;
      acc.fat += Number(m.fat) || 0;
      acc.carbs += Number(m.carbs) || 0;
      return acc;
    }, { calories: 0, salt: 0, fat: 0, carbs: 0 });

    mealTotals.calories = Math.round(mealTotals.calories);
    mealTotals.salt = Number(mealTotals.salt.toFixed(1));
    mealTotals.fat = Number(mealTotals.fat.toFixed(1));
    mealTotals.carbs = Number(mealTotals.carbs.toFixed(1));

    const exerciseTotals = exercises.reduce(function (acc, e) {
      acc.calories += Number(e.calories) || 0;
      acc.minutes += Number(e.minutes) || 0;
      return acc;
    }, { calories: 0, minutes: 0 });

    return {
      date: targetDate,
      meals: meals,
      exercises: exercises,
      mealTotals: mealTotals,
      exerciseTotals: exerciseTotals
    };
  }

  /**
   * 栄養素ごとの判定と改善アドバイスを生成する
   */
  function evaluateNutritionAndBalance(state, targetDate) {
    const day = summarizeDay(state, targetDate);
    const targets = getActiveDailyTargets(state);
    const m = day.mealTotals;
    const ex = day.exerciseTotals;

    const advices = [];
    let score = 100;

    // 記録が0件のとき
    if (day.meals.length === 0 && day.exercises.length === 0) {
      return {
        day: day,
        targets: targets,
        score: 0,
        balanceLabel: "未記録",
        balanceStatus: "neutral",
        netDiffKcal: 0,
        statuses: {
          calories: { label: "未記録", status: "neutral" },
          salt: { label: "未記録", status: "neutral" },
          fat: { label: "未記録", status: "neutral" },
          carbs: { label: "未記録", status: "neutral" }
        },
        advices: [{
          level: "ok",
          title: "記録を始めましょう",
          body: "この日の食事や運動を登録すると、栄養バランスと消費カロリーの評価・改善アドバイスが自動表示されます。"
        }]
      };
    }

    // 1. カロリーと運動のバランス評価
    //    実質収支 ＝ 摂取カロリー - (目標カロリー + 運動消費の調整分)
    //    ※運動で消費した分は余裕が生まれるため、実質比較 = 摂取 - 運動消費 vs (目標 - 運動目標)
    const effectiveIntake = m.calories - ex.calories;
    const netTarget = targets.calories - targets.exerciseCalories;
    const netDiff = effectiveIntake - netTarget;

    let calStatus = { label: "適正", status: "ok" };
    if (m.calories === 0) {
      calStatus = { label: "未入力", status: "neutral" };
      score -= 15;
    } else if (netDiff > 350) {
      calStatus = { label: "過多傾向", status: "danger" };
      score -= 22;
      const walkMinNeeded = Math.max(15, Math.round(netDiff / 4.8));
      advices.push({
        level: "danger",
        title: `摂取エネルギーが目標より約 +${netDiff}kcal 多めです`,
        body: `運動消費(${ex.calories}kcal)を差し引いてもプラス超過です。次回は主食を2〜3割控えるか、約${walkMinNeeded}分のウォーキングを追加するとバランスが整います。`
      });
    } else if (netDiff > 150) {
      calStatus = { label: "やや多め", status: "warn" };
      score -= 10;
      advices.push({
        level: "warn",
        title: `エネルギー収支がややプラス（+${netDiff}kcal）です`,
        body: "あと少しの調整で理想値です。間食や夜の油ものを控え、15〜20分の軽い運動を取り入れると理想的です。"
      });
    } else if (netDiff < -450) {
      calStatus = { label: "不足注意", status: "info" };
      score -= 12;
      advices.push({
        level: "warn",
        title: "摂取カロリーが少なすぎます",
        body: "エネルギー不足が続くと筋肉量の低下や疲れやすさにつながります。主食・魚・肉・乳製品などをバランスよく補いましょう。"
      });
    } else {
      advices.push({
        level: "ok",
        title: "食事量と運動量のバランスが良好です！",
        body: `食事 ${m.calories}kcal に対して運動で ${ex.calories}kcal 消費しており、目標ラインにきれいに収まっています。`
      });
    }

    // 2. 塩分チェック
    let saltStatus = { label: "適正", status: "ok" };
    if (m.salt > targets.saltMax + 1.5) {
      saltStatus = { label: "塩分過多", status: "danger" };
      score -= 20;
      advices.push({
        level: "danger",
        title: `塩分が高めです（${m.salt}g / 目安 ${targets.saltMax}g未満）`,
        body: "麺類のスープを残す、醤油・ソースは「かける」より「つける」にする、カリウム豊富な野菜・海藻・果物を摂ることで塩分排出を助けられます。"
      });
    } else if (m.salt > targets.saltMax) {
      saltStatus = { label: "やや高め", status: "warn" };
      score -= 10;
      advices.push({
        level: "warn",
        title: `塩分が目安を少し超えています（${m.salt}g）`,
        body: "次の食事は汁物を半分にする、またはお酢や香辛料・出汁の旨味を活用して減塩を意識してみてください。"
      });
    }

    // 3. 油［脂質］チェック
    let fatStatus = { label: "適正", status: "ok" };
    if (m.fat > targets.fatMax + 12) {
      fatStatus = { label: "脂質過多", status: "danger" };
      score -= 16;
      advices.push({
        level: "danger",
        title: `油（脂質）が多めです（${m.fat}g / 目安 ${targets.fatMin}〜${targets.fatMax}g）`,
        body: "揚げ物や脂身の多い肉・洋菓子が重なっている可能性があります。蒸し料理・焼き魚・ノンオイルドレッシングに切り替えるとスッキリします。"
      });
    } else if (m.fat > targets.fatMax) {
      fatStatus = { label: "やや多め", status: "warn" };
      score -= 8;
      advices.push({
        level: "warn",
        title: `脂質がやや高めです（${m.fat}g）`,
        body: "おやつはナッツ少量に留め、次の食事では鶏むね肉や白身魚・豆腐などの低脂質なたんぱく質を選ぶとバランスが整います。"
      });
    } else if (m.calories > 500 && m.fat < targets.fatMin * 0.65) {
      fatStatus = { label: "脂質不足", status: "info" };
      score -= 6;
      advices.push({
        level: "ok",
        title: `脂質が控えめです（${m.fat}g）`,
        body: "良質な油（青魚、オリーブオイル、アボカド、少量のナッツ）はホルモンや肌・ビタミンの吸収に必要です。適度に摂りましょう。"
      });
    }

    // 4. 糖［糖質］チェック
    let carbsStatus = { label: "適正", status: "ok" };
    if (m.carbs > targets.carbsMax + 30) {
      carbsStatus = { label: "糖質過多", status: "danger" };
      score -= 16;
      advices.push({
        level: "danger",
        title: `糖質が多めです（${m.carbs}g / 目安 ${targets.carbsMin}〜${targets.carbsMax}g）`,
        body: "ご飯・麺・パン・甘い飲み物が重なると血糖値が急上昇しやすくなります。野菜・海藻を先に食べ、主食を少し減らして副菜を増やしましょう。"
      });
    } else if (m.carbs > targets.carbsMax) {
      carbsStatus = { label: "やや多め", status: "warn" };
      score -= 8;
      advices.push({
        level: "warn",
        title: `糖質が目安より少し多めです（${m.carbs}g）`,
        body: "食後の軽い散歩（10〜15分）を取り入れると、糖の消費が促され脂肪として蓄積されにくくなります。"
      });
    } else if (m.calories > 500 && m.carbs < targets.carbsMin * 0.65) {
      carbsStatus = { label: "糖質不足", status: "info" };
      score -= 6;
      advices.push({
        level: "warn",
        title: `糖質が少なめです（${m.carbs}g）`,
        body: "糖質を極端に減らしすぎると集中力低下や運動パフォーマンスの低下につながります。雑穀米や果物など質の良い糖質を適度に摂りましょう。"
      });
    }

    // 5. 運動量チェック
    if (ex.calories === 0) {
      score -= 10;
      advices.push({
        level: "warn",
        title: "この日の運動記録がまだありません",
        body: `目標の運動消費（${targets.exerciseCalories}kcal）に向けて、まずは15〜20分のウォーキングやストレッチから始めてみましょう。`
      });
    } else if (ex.calories > targets.exerciseCalories * 1.8 || ex.minutes > 120) {
      advices.push({
        level: "info",
        title: `運動量がかなり多めです（消費 ${ex.calories}kcal / ${ex.minutes}分）`,
        body: "とてもよく動けていますが、疲労が溜まりやすい状態です。ストレッチや水分・たんぱく質補給、十分な休養も意識してください。"
      });
    } else if (ex.calories >= targets.exerciseCalories) {
      advices.push({
        level: "ok",
        title: `目標運動量を達成！（消費 ${ex.calories}kcal / ${ex.minutes}分）`,
        body: "素晴らしい活動量です！水分補給とストレッチを忘れずに行い、しっかり回復させましょう。"
      });
    } else {
      const remainKcal = targets.exerciseCalories - ex.calories;
      advices.push({
        level: "warn",
        title: `運動目標まであと ${remainKcal}kcal です（現在 ${ex.calories}kcal）`,
        body: "あともう少しの活動で目標に届きます。こまめに歩く・階段を使う・寝る前のストレッチなどを取り入れてみましょう。"
      });
    }

    score = Math.max(15, Math.min(100, score));
    let balanceLabel = "良好なバランス";
    let balanceStatus = "ok";
    if (score >= 85) {
      balanceLabel = "理想的なバランス";
      balanceStatus = "ok";
    } else if (score >= 65) {
      balanceLabel = "まずまず良好・微調整";
      balanceStatus = "warn";
    } else {
      balanceLabel = "偏り・改善の余地あり";
      balanceStatus = "danger";
    }

    return {
      day: day,
      targets: targets,
      score: score,
      balanceLabel: balanceLabel,
      balanceStatus: balanceStatus,
      netDiffKcal: netDiff,
      statuses: {
        calories: calStatus,
        salt: saltStatus,
        fat: fatStatus,
        carbs: carbsStatus
      },
      advices: advices
    };
  }

  /**
   * 期間別（「日」「週」「月」「年」）の集計データを作成する
   */
  function aggregatePeriod(state, baseDateYmd, period) {
    const meals = state.meals || [];
    const exercises = state.exercises || [];
    const buckets = [];

    if (period === "day") {
      // 時間帯（食事区分）別の内訳 ＋ 運動合計
      const mealOrder = ["朝食", "昼食", "夕食", "間食"];
      mealOrder.forEach(function (type) {
        const list = meals.filter(function (m) { return m.date === baseDateYmd && m.mealType === type; });
        const sum = sumNutrients(list);
        buckets.push({
          key: type,
          label: type,
          intakeKcal: sum.calories,
          salt: sum.salt,
          fat: sum.fat,
          carbs: sum.carbs,
          burnKcal: 0,
          exerciseMinutes: 0,
          mealCount: list.length,
          exerciseCount: 0
        });
      });
      const dayEx = exercises.filter(function (e) { return e.date === baseDateYmd; });
      const exSum = sumExercises(dayEx);
      buckets.push({
        key: "運動",
        label: "運動消費",
        intakeKcal: 0,
        salt: 0,
        fat: 0,
        carbs: 0,
        burnKcal: exSum.calories,
        exerciseMinutes: exSum.minutes,
        mealCount: 0,
        exerciseCount: dayEx.length
      });
    } else if (period === "week") {
      // 選択日を含む直近7日間（6日前〜選択日）
      for (let i = -6; i <= 0; i++) {
        const d = ST.shiftDate(baseDateYmd, i);
        const dayMeals = meals.filter(function (m) { return m.date === d; });
        const dayEx = exercises.filter(function (e) { return e.date === d; });
        const mSum = sumNutrients(dayMeals);
        const eSum = sumExercises(dayEx);
        buckets.push({
          key: d,
          label: d.slice(5).replace("-", "/"),
          intakeKcal: mSum.calories,
          salt: mSum.salt,
          fat: mSum.fat,
          carbs: mSum.carbs,
          burnKcal: eSum.calories,
          exerciseMinutes: eSum.minutes,
          mealCount: dayMeals.length,
          exerciseCount: dayEx.length
        });
      }
    } else if (period === "month") {
      // 選択日が属する月の1日〜末日
      const parts = baseDateYmd.split("-").map(Number);
      const y = parts[0];
      const m = parts[1];
      const daysInMonth = new Date(y, m, 0).getDate();
      const prefix = `${y}-${String(m).padStart(2, "0")}-`;

      for (let day = 1; day <= daysInMonth; day++) {
        const d = prefix + String(day).padStart(2, "0");
        const dayMeals = meals.filter(function (item) { return item.date === d; });
        const dayEx = exercises.filter(function (item) { return item.date === d; });
        const mSum = sumNutrients(dayMeals);
        const eSum = sumExercises(dayEx);
        buckets.push({
          key: d,
          label: `${day}日`,
          intakeKcal: mSum.calories,
          salt: mSum.salt,
          fat: mSum.fat,
          carbs: mSum.carbs,
          burnKcal: eSum.calories,
          exerciseMinutes: eSum.minutes,
          mealCount: dayMeals.length,
          exerciseCount: dayEx.length
        });
      }
    } else if (period === "year") {
      // 選択日が属する年の1月〜12月
      const y = baseDateYmd.split("-")[0];
      for (let month = 1; month <= 12; month++) {
        const prefix = `${y}-${String(month).padStart(2, "0")}-`;
        const mMeals = meals.filter(function (item) { return item.date && item.date.indexOf(prefix) === 0; });
        const mEx = exercises.filter(function (item) { return item.date && item.date.indexOf(prefix) === 0; });
        const mSum = sumNutrients(mMeals);
        const eSum = sumExercises(mEx);
        buckets.push({
          key: prefix.slice(0, 7),
          label: `${month}月`,
          intakeKcal: mSum.calories,
          salt: mSum.salt,
          fat: mSum.fat,
          carbs: mSum.carbs,
          burnKcal: eSum.calories,
          exerciseMinutes: eSum.minutes,
          mealCount: mMeals.length,
          exerciseCount: mEx.length
        });
      }
    }

    const totals = buckets.reduce(function (acc, b) {
      acc.intakeKcal += b.intakeKcal;
      acc.salt += b.salt;
      acc.fat += b.fat;
      acc.carbs += b.carbs;
      acc.burnKcal += b.burnKcal;
      acc.exerciseMinutes += b.exerciseMinutes;
      acc.mealCount += b.mealCount;
      acc.exerciseCount += b.exerciseCount;
      return acc;
    }, {
      intakeKcal: 0, salt: 0, fat: 0, carbs: 0,
      burnKcal: 0, exerciseMinutes: 0, mealCount: 0, exerciseCount: 0
    });

    totals.intakeKcal = Math.round(totals.intakeKcal);
    totals.salt = Number(totals.salt.toFixed(1));
    totals.fat = Number(totals.fat.toFixed(1));
    totals.carbs = Number(totals.carbs.toFixed(1));
    totals.burnKcal = Math.round(totals.burnKcal);

    return {
      period: period,
      buckets: buckets,
      totals: totals
    };
  }

  function sumNutrients(list) {
    const res = list.reduce(function (acc, m) {
      acc.calories += Number(m.calories) || 0;
      acc.salt += Number(m.salt) || 0;
      acc.fat += Number(m.fat) || 0;
      acc.carbs += Number(m.carbs) || 0;
      return acc;
    }, { calories: 0, salt: 0, fat: 0, carbs: 0 });
    res.calories = Math.round(res.calories);
    res.salt = Number(res.salt.toFixed(1));
    res.fat = Number(res.fat.toFixed(1));
    res.carbs = Number(res.carbs.toFixed(1));
    return res;
  }

  function sumExercises(list) {
    const res = list.reduce(function (acc, e) {
      acc.calories += Number(e.calories) || 0;
      acc.minutes += Number(e.minutes) || 0;
      return acc;
    }, { calories: 0, minutes: 0 });
    res.calories = Math.round(res.calories);
    return res;
  }

  /**
   * 運動記録の過不足・週間バランス・種目バランスを評価しアドバイスを生成する
   */
  function evaluateExerciseStatus(state, targetDate) {
    const day = summarizeDay(state, targetDate);
    const targets = getActiveDailyTargets(state);
    const ex = day.exerciseTotals;
    const m = day.mealTotals;
    const targetKcal = Math.max(100, targets.exerciseCalories);
    const pct = Math.round((ex.calories / targetKcal) * 100);

    // 直近7日間の運動を集計
    let weekDaysActive = 0;
    let weekTotalMinutes = 0;
    let weekTotalKcal = 0;
    const categoryCounts = { "有酸素": 0, "筋力": 0, "柔軟・回復": 0, "その他": 0 };

    for (let i = -6; i <= 0; i++) {
      const d = ST.shiftDate(targetDate, i);
      const dayEx = (state.exercises || []).filter(function (e) { return e.date === d; });
      if (dayEx.length > 0) {
        weekDaysActive += 1;
        dayEx.forEach(function (item) {
          weekTotalMinutes += Number(item.minutes) || 0;
          weekTotalKcal += Number(item.calories) || 0;
          const preset = (CFG.exercisePresets || []).find(function (p) { return p.id === item.presetId; });
          const cat = preset ? preset.category : "その他";
          if (cat === "有酸素") categoryCounts["有酸素"] += 1;
          else if (cat === "筋力") categoryCounts["筋力"] += 1;
          else if (cat === "柔軟・回復") categoryCounts["柔軟・回復"] += 1;
          else categoryCounts["その他"] += 1;
        });
      }
    }

    const advices = [];
    let statusLabel = "適正";
    let statusType = "ok";

    // 1. 今日の運動量（過不足）
    if (ex.calories === 0) {
      statusLabel = "運動不足（未記録）";
      statusType = "warn";
      const walkMin = Math.max(15, Math.round(targetKcal / 4.2));
      advices.push({
        level: "warn",
        title: `今日の運動がまだ記録されていません（目標 ${targetKcal}kcal）`,
        body: `まずはウォーキング約${walkMin}分、またはストレッチや家事を15〜20分行うだけでも代謝アップにつながります。`
      });
    } else if (ex.calories < targetKcal * 0.6) {
      const shortKcal = targetKcal - ex.calories;
      const walkMin = Math.max(10, Math.round(shortKcal / 4.2));
      statusLabel = "やや不足";
      statusType = "warn";
      advices.push({
        level: "warn",
        title: `目標の運動量まであと ${shortKcal}kcal 不足しています（達成率 ${pct}%）`,
        body: `早歩きで約${walkMin}分、または筋トレ15分ほど追加すると今日の目標にちょうど届きます。`
      });
    } else if (ex.calories < targetKcal) {
      const shortKcal = targetKcal - ex.calories;
      statusLabel = "あと少しで達成";
      statusType = "info";
      advices.push({
        level: "info",
        title: `目標まであと少し！（あと ${shortKcal}kcal / 達成率 ${pct}%）`,
        body: "お風呂上がりのストレッチや10〜15分の軽い散歩を足すと、1日の目標をクリアできます。"
      });
    } else if (ex.calories > targetKcal * 1.8 || ex.minutes > 120) {
      statusLabel = "運動量多め・休養も大切";
      statusType = "info";
      advices.push({
        level: "info",
        title: `今日は運動量がかなり多めです（${ex.calories}kcal / ${ex.minutes}分）`,
        body: "しっかり頑張れていますが、過度な負荷は疲労やケガのもとになります。水分・たんぱく質補給とストレッチ、十分な睡眠で回復を優先しましょう。"
      });
    } else {
      statusLabel = "適正・目標達成";
      statusType = "ok";
      advices.push({
        level: "ok",
        title: `今日の目標運動量を達成しています（${ex.calories}kcal / ${ex.minutes}分）`,
        body: "無理のない範囲でしっかり消費できています。この調子で心地よいペースを続けましょう。"
      });
    }

    // 2. 週間ペース（過不足・休息日の有無）
    if (weekDaysActive <= 2 || weekTotalMinutes < 60) {
      advices.push({
        level: "warn",
        title: `直近7日間の運動が少なめです（実施 ${weekDaysActive}日 / 合計 ${weekTotalMinutes}分）`,
        body: "健康維持・体づくりの目安は「週3〜5日・週150分前後」です。まずは1日15〜20分の軽い運動から日数を増やしてみましょう。"
      });
    } else if (weekDaysActive === 7 && weekTotalMinutes >= 280) {
      advices.push({
        level: "info",
        title: `7日連続でよく頑張っています（合計 ${weekTotalMinutes}分）`,
        body: "毎日継続できていて素晴らしいです！筋肉の回復やコンディション維持のため、週1〜2日は軽いストレッチ中心の休養日もおすすめです。"
      });
    } else {
      advices.push({
        level: "ok",
        title: `週間ペースが良好です（直近7日で ${weekDaysActive}日 / 合計 ${weekTotalMinutes}分）`,
        body: "継続しやすいとても良いリズムです。体調に合わせて強度を調整しながら続けましょう。"
      });
    }

    // 3. 種目バランス（有酸素・筋力・柔軟）
    const hasAerobic = categoryCounts["有酸素"] > 0;
    const hasStrength = categoryCounts["筋力"] > 0;
    if (hasAerobic && !hasStrength) {
      advices.push({
        level: "info",
        title: "有酸素運動が中心です（筋力トレーニングもプラス推奨）",
        body: "ウォーキング等は脂肪燃焼に効果的ですが、週2回ほどスクワットやヨガ等の筋トレを取り入れると、基礎代謝が保たれ引き締まりやすくなります。"
      });
    } else if (!hasAerobic && hasStrength) {
      advices.push({
        level: "info",
        title: "筋トレ中心のメニューです（有酸素・ストレッチも相性◎）",
        body: "筋力維持に効果的です！合間にウォーキングなどの軽い有酸素やストレッチを組み合わせると、巡りが良くなり疲労も抜けやすくなります。"
      });
    } else if (hasAerobic && hasStrength) {
      advices.push({
        level: "ok",
        title: "有酸素運動と筋トレのバランスが良好です",
        body: "脂肪燃焼と筋力キープの両方にアプローチできています。仕上げのストレッチも取り入れるとさらに効果的です。"
      });
    }

    // 4. 食事量との連動アドバイス
    if (m.calories > targets.calories + 200 && ex.calories < targetKcal) {
      const extraKcal = m.calories - targets.calories;
      advices.push({
        level: "warn",
        title: `食事が多めの日（目標より +${extraKcal}kcal）のため、少し多めの運動がおすすめ`,
        body: "食後30〜60分後に15〜20分ほど軽く歩くと、血糖値の急上昇を抑えてエネルギーを消費しやすくなります。"
      });
    } else if (m.calories > 0 && m.calories < targets.calories * 0.65 && ex.calories > targetKcal * 1.2) {
      advices.push({
        level: "warn",
        title: "食事量が少なめの状態で運動量が多くなっています",
        body: "エネルギー不足でめまいや筋肉減少が起きないよう、運動前後にバナナ・おにぎり・ヨーグルト等で軽く栄養を補いましょう。"
      });
    }

    return {
      dayCalories: ex.calories,
      dayMinutes: ex.minutes,
      targetCalories: targetKcal,
      achievementPct: pct,
      statusLabel: statusLabel,
      statusType: statusType,
      weekDaysActive: weekDaysActive,
      weekTotalMinutes: weekTotalMinutes,
      weekTotalKcal: Math.round(weekTotalKcal),
      advices: advices
    };
  }

  global.HealthcareNutrition = {
    calcBmr: calcBmr,
    calcBodySupportA: calcBodySupportA,
    calcBodySupportB: calcBodySupportB,
    getActiveDailyTargets: getActiveDailyTargets,
    calcExerciseCalories: calcExerciseCalories,
    summarizeDay: summarizeDay,
    evaluateNutritionAndBalance: evaluateNutritionAndBalance,
    evaluateExerciseStatus: evaluateExerciseStatus,
    aggregatePeriod: aggregatePeriod
  };
})(window);
