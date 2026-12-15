/**
 * ============================================================================
 * メインUIコントローラ (app.js)
 * ============================================================================
 * ・画面タブ切り替え、フォーム操作、写真リサイズ＆プレビュー、
 *   ローカル保存、JSON/CSV入出力、体型サポートA/B切替を制御します。
 * ・文字コード：UTF-8（BOMなし）
 * ============================================================================
 */
(function (global) {
  "use strict";

  const CFG = global.HEALTHCARE_CONFIG;
  const ST = global.HealthcareStorage;
  const NU = global.HealthcareNutrition;
  const CH = global.HealthcareCharts;

  let state = ST.loadState();
  let selectedDate = ST.formatDateYMD(new Date());
  let activeTab = "dashboard";
  let dashboardPeriod = "week";
  let dashboardMetric = "calories";
  let exercisePeriod = "week";
  let mealFilterMode = "selectedDate"; // "selectedDate" | "all"
  let exerciseFilterMode = "selectedDate";
  let editingMealId = null;
  let editingExerciseId = null;
  let currentMealPhoto = "";
  let currentPresetBase = null; // { calories, salt, fat, carbs }

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      el.classList.remove("is-visible");
    }, 2800);
  }

  function persistAndRender(message) {
    const res = ST.saveState(state);
    if (!res.ok) {
      alert(res.error);
      return;
    }
    renderAll();
    if (message) showToast(message);
  }

  /**
   * 初期化
   */
  function init() {
    if (CFG && CFG.appTitle) {
      const t = $("appTitle");
      const sub = $("appSubtitle");
      if (t) t.textContent = CFG.appTitle;
      if (sub) sub.textContent = CFG.appSubtitle;
    }

    $("selectedDateInput").value = selectedDate;
    $("mealDateInput").value = selectedDate;
    $("exerciseDateInput").value = selectedDate;

    bindEvents();
    populatePresetSelectors();
    syncBodyFormsFromState();
    renderAll();
  }

  /**
   * すべてのイベントを登録する
   */
  function bindEvents() {
    // 日付ピッカー
    $("selectedDateInput").addEventListener("change", function (e) {
      if (e.target.value) {
        selectedDate = e.target.value;
        $("mealDateInput").value = selectedDate;
        $("exerciseDateInput").value = selectedDate;
        renderAll();
      }
    });

    $("todayBtn").addEventListener("click", function () {
      selectedDate = ST.formatDateYMD(new Date());
      $("selectedDateInput").value = selectedDate;
      $("mealDateInput").value = selectedDate;
      $("exerciseDateInput").value = selectedDate;
      renderAll();
      showToast("今日の日付に移動しました");
    });

    // ナビタブ
    document.querySelectorAll("[data-tab-target]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-tab-target"));
      });
    });

    // ダッシュボード期間・指標切替
    document.querySelectorAll("[data-dash-period]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        dashboardPeriod = btn.getAttribute("data-dash-period");
        renderDashboard();
      });
    });

    $("dashboardMetricSelect").addEventListener("change", function (e) {
      dashboardMetric = e.target.value;
      renderDashboardChartAndTable();
    });

    // 運動タブ期間切替
    document.querySelectorAll("[data-ex-period]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        exercisePeriod = btn.getAttribute("data-ex-period");
        renderExerciseTab();
      });
    });

    // 食事フォーム・写真・プリセット
    $("mealPresetCategory").addEventListener("change", renderMealPresets);
    $("mealPresetSearch").addEventListener("input", renderMealPresets);

    document.querySelectorAll("[data-portion-mult]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const mult = Number(btn.getAttribute("data-portion-mult"));
        applyPortionMultiplier(mult);
      });
    });

    const dropzone = $("photoDropzone");
    const fileInput = $("mealPhotoInput");
    dropzone.addEventListener("click", function () { fileInput.click(); });
    dropzone.addEventListener("dragover", function (e) {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", function () {
      dropzone.classList.remove("is-dragover");
    });
    dropzone.addEventListener("drop", function (e) {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handlePhotoFile(e.dataTransfer.files[0]);
      }
    });
    fileInput.addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) {
        handlePhotoFile(e.target.files[0]);
      }
    });
    $("removePhotoBtn").addEventListener("click", function () {
      currentMealPhoto = "";
      $("mealPhotoInput").value = "";
      updatePhotoPreviewUI();
    });

    $("mealForm").addEventListener("submit", handleMealSubmit);
    $("cancelMealEditBtn").addEventListener("click", resetMealForm);
    $("mealFilterSelect").addEventListener("change", function (e) {
      mealFilterMode = e.target.value;
      renderMealList();
    });

    // 運動フォーム
    $("exercisePresetSelect").addEventListener("change", handleExercisePresetOrParamChange);
    $("exerciseMinutesInput").addEventListener("input", handleExercisePresetOrParamChange);
    $("exerciseIntensitySelect").addEventListener("change", handleExercisePresetOrParamChange);
    $("exerciseForm").addEventListener("submit", handleExerciseSubmit);
    $("cancelExerciseEditBtn").addEventListener("click", resetExerciseForm);
    $("exerciseFilterSelect").addEventListener("change", function (e) {
      exerciseFilterMode = e.target.value;
      renderExerciseList();
    });

    // 体型サポート A / B 切替＆入力連動
    document.querySelectorAll("[data-body-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.goalPlan.mode = btn.getAttribute("data-body-mode");
        persistAndRender();
      });
    });

    ["profileGender", "profileAge", "profileHeight", "profileWeight", "profileActivity"].forEach(function (id) {
      $(id).addEventListener("input", handleProfileChange);
      $(id).addEventListener("change", handleProfileChange);
    });

    ["goalTypeSelect", "goalTargetWeight", "goalWeeksSelect", "goalApplyCheckbox"].forEach(function (id) {
      $(id).addEventListener("input", handleGoalPlanChange);
      $(id).addEventListener("change", handleGoalPlanChange);
    });

    $("copyStandardToPlanBBtn").addEventListener("click", function () {
      const supA = NU.calcBodySupportA(state.profile);
      state.goalPlan.targetWeightKg = supA.standardWeight;
      state.goalPlan.mode = "B";
      syncBodyFormsFromState();
      persistAndRender("標準体重（BMI 22）を目標プランBにセットしました");
    });

    // データ管理（JSON / CSV / サンプル再投入 / 初期化）
    $("exportJsonBtn").addEventListener("click", function () {
      const fname = `healthcare-backup-${ST.formatDateYMD(new Date())}.json`;
      ST.downloadTextFile(fname, JSON.stringify(state, null, 2), "application/json;charset=utf-8");
      showToast("JSONバックアップを書き出しました");
    });

    $("exportCsvBtn").addEventListener("click", function () {
      const fname = `healthcare-records-${ST.formatDateYMD(new Date())}.csv`;
      const csv = ST.exportToCsv(state);
      ST.downloadTextFile(fname, csv, "text/csv;charset=utf-8");
      showToast("CSVファイルを書き出しました");
    });

    $("importJsonInput").addEventListener("change", handleImportJson);
    $("importCsvInput").addEventListener("change", handleImportCsv);

    $("reloadSampleBtn").addEventListener("click", function () {
      if (!confirm("サンプルデータを再投入しますか？（現在の記録はサンプルデータに置き換わります）")) return;
      state = ST.createSampleState();
      syncBodyFormsFromState();
      persistAndRender("サンプルデータを再投入しました");
    });

    $("resetAllBtn").addEventListener("click", function () {
      if (!confirm("すべての食事・運動記録を消去して空の状態にしますか？（プロフィール設定は保持されます）")) return;
      state.meals = [];
      state.exercises = [];
      persistAndRender("すべての記録を初期化しました");
    });
  }

  function switchTab(tabId) {
    activeTab = tabId;
    document.querySelectorAll("[data-tab-target]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-tab-target") === tabId);
    });
    document.querySelectorAll(".tab-panel").forEach(function (panel) {
      panel.classList.toggle("is-active", panel.id === "panel-" + tabId);
    });
    renderAll();
  }

  /**
   * プリセット選択肢を初期化
   */
  function populatePresetSelectors() {
    // 食事カテゴリ
    const catSelect = $("mealPresetCategory");
    const cats = [];
    (CFG.mealPresets || []).forEach(function (p) {
      if (cats.indexOf(p.category) === -1) cats.push(p.category);
    });
    catSelect.innerHTML = '<option value="ALL">すべてのカテゴリ</option>' +
      cats.map(function (c) { return `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`; }).join("");

    renderMealPresets();

    // 運動種目
    const exSelect = $("exercisePresetSelect");
    exSelect.innerHTML = (CFG.exercisePresets || []).map(function (p) {
      return `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}（METs ${p.mets}）</option>`;
    }).join("") + '<option value="custom">自由入力（手動で消費カロリー入力）</option>';

    // 運動強度
    const intSelect = $("exerciseIntensitySelect");
    intSelect.innerHTML = (CFG.intensityOptions || []).map(function (o) {
      return `<option value="${escapeHtml(o.id)}" ${o.id === "normal" ? "selected" : ""}>${escapeHtml(o.label)}</option>`;
    }).join("");

    handleExercisePresetOrParamChange();
  }

  /**
   * 料理プリセット一覧描画
   */
  function renderMealPresets() {
    const cat = $("mealPresetCategory").value;
    const kw = ($("mealPresetSearch").value || "").trim().toLowerCase();
    const listEl = $("mealPresetList");

    const filtered = (CFG.mealPresets || []).filter(function (p) {
      const okCat = cat === "ALL" || p.category === cat;
      const okKw = !kw || p.name.toLowerCase().indexOf(kw) !== -1 || p.category.toLowerCase().indexOf(kw) !== -1;
      return okCat && okKw;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">該当する料理が見つかりません。下の入力欄から手入力できます。</div>';
      return;
    }

    listEl.innerHTML = filtered.map(function (p) {
      return (
        `<div class="preset-item" data-preset-id="${escapeHtml(p.id)}">` +
        `<div class="preset-item-name">${escapeHtml(p.name)}</div>` +
        `<div class="preset-item-meta">${p.calories}kcal / 塩${p.salt}g / 脂${p.fat}g / 糖${p.carbs}g</div>` +
        `<div class="btn-group" style="margin-top:6px;">` +
        `<button type="button" class="btn btn-outline btn-sm" data-preset-action="set" data-id="${escapeHtml(p.id)}">セット</button>` +
        `<button type="button" class="btn btn-outline btn-sm" data-preset-action="add" data-id="${escapeHtml(p.id)}">＋合算</button>` +
        `</div></div>`
      );
    }).join("");

    listEl.querySelectorAll("[data-preset-action]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-id");
        const act = btn.getAttribute("data-preset-action");
        const preset = (CFG.mealPresets || []).find(function (x) { return x.id === id; });
        if (!preset) return;

        if (act === "set") {
          $("mealNameInput").value = preset.name;
          $("mealCaloriesInput").value = preset.calories;
          $("mealSaltInput").value = preset.salt;
          $("mealFatInput").value = preset.fat;
          $("mealCarbsInput").value = preset.carbs;
          currentPresetBase = {
            calories: preset.calories,
            salt: preset.salt,
            fat: preset.fat,
            carbs: preset.carbs
          };
          showToast(`「${preset.name}」をセットしました`);
        } else {
          const curName = $("mealNameInput").value.trim();
          $("mealNameInput").value = curName ? `${curName} ＋ ${preset.name}` : preset.name;
          const nextCal = Math.round((Number($("mealCaloriesInput").value) || 0) + preset.calories);
          const nextSalt = Number(((Number($("mealSaltInput").value) || 0) + preset.salt).toFixed(1));
          const nextFat = Number(((Number($("mealFatInput").value) || 0) + preset.fat).toFixed(1));
          const nextCarbs = Number(((Number($("mealCarbsInput").value) || 0) + preset.carbs).toFixed(1));
          $("mealCaloriesInput").value = nextCal;
          $("mealSaltInput").value = nextSalt;
          $("mealFatInput").value = nextFat;
          $("mealCarbsInput").value = nextCarbs;
          currentPresetBase = { calories: nextCal, salt: nextSalt, fat: nextFat, carbs: nextCarbs };
          showToast(`「${preset.name}」を合算しました`);
        }
      });
    });
  }

  function applyPortionMultiplier(mult) {
    const base = currentPresetBase || {
      calories: Number($("mealCaloriesInput").value) || 0,
      salt: Number($("mealSaltInput").value) || 0,
      fat: Number($("mealFatInput").value) || 0,
      carbs: Number($("mealCarbsInput").value) || 0
    };
    if (!currentPresetBase) {
      currentPresetBase = Object.assign({}, base);
    }
    $("mealCaloriesInput").value = Math.round(base.calories * mult);
    $("mealSaltInput").value = Number((base.salt * mult).toFixed(1));
    $("mealFatInput").value = Number((base.fat * mult).toFixed(1));
    $("mealCarbsInput").value = Number((base.carbs * mult).toFixed(1));
    showToast(`分量を ×${mult} に調整しました`);
  }

  /**
   * 写真ファイルを読み込み、Canvasで軽量リサイズ（最大480px）してプレビュー表示
   */
  function handlePhotoFile(file) {
    if (!file.type || file.type.indexOf("image/") !== 0) {
      alert("画像ファイル（JPG / PNG / WebP 等）を選択してください。");
      return;
    }
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        const maxSide = 480;
        let w = img.width;
        let h = img.height;
        if (w > maxSide || h > maxSide) {
          if (w >= h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        currentMealPhoto = canvas.toDataURL("image/jpeg", 0.78);
        updatePhotoPreviewUI();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function updatePhotoPreviewUI() {
    const wrap = $("photoPreviewWrap");
    const img = $("photoPreviewImg");
    const placeholder = $("photoPlaceholderText");
    if (currentMealPhoto) {
      img.src = currentMealPhoto;
      wrap.style.display = "inline-block";
      placeholder.style.display = "none";
    } else {
      img.removeAttribute("src");
      wrap.style.display = "none";
      placeholder.style.display = "block";
    }
  }

  function handleMealSubmit(e) {
    e.preventDefault();
    const record = {
      id: editingMealId || ("m_" + Date.now()),
      date: $("mealDateInput").value || selectedDate,
      mealType: $("mealTypeSelect").value,
      name: $("mealNameInput").value.trim() || "食事記録",
      calories: Math.max(0, Math.round(Number($("mealCaloriesInput").value) || 0)),
      salt: Math.max(0, Number((Number($("mealSaltInput").value) || 0).toFixed(1))),
      fat: Math.max(0, Number((Number($("mealFatInput").value) || 0).toFixed(1))),
      carbs: Math.max(0, Number((Number($("mealCarbsInput").value) || 0).toFixed(1))),
      memo: $("mealMemoInput").value.trim(),
      photo: currentMealPhoto
    };

    if (editingMealId) {
      state.meals = state.meals.map(function (m) {
        return m.id === editingMealId ? record : m;
      });
      resetMealForm();
      persistAndRender("食事記録を更新しました");
    } else {
      state.meals.unshift(record);
      resetMealForm();
      persistAndRender("食事を記録しました");
    }
  }

  function resetMealForm() {
    editingMealId = null;
    currentPresetBase = null;
    currentMealPhoto = "";
    $("mealDateInput").value = selectedDate;
    $("mealTypeSelect").value = "昼食";
    $("mealNameInput").value = "";
    $("mealCaloriesInput").value = "";
    $("mealSaltInput").value = "";
    $("mealFatInput").value = "";
    $("mealCarbsInput").value = "";
    $("mealMemoInput").value = "";
    $("mealPhotoInput").value = "";
    $("mealSubmitBtn").textContent = "この食事を記録する";
    $("cancelMealEditBtn").style.display = "none";
    updatePhotoPreviewUI();
  }

  function handleExercisePresetOrParamChange() {
    const presetId = $("exercisePresetSelect").value;
    const minutes = Math.max(1, Number($("exerciseMinutesInput").value) || 30);
    const intensity = $("exerciseIntensitySelect").value;

    if (presetId !== "custom") {
      const preset = (CFG.exercisePresets || []).find(function (p) { return p.id === presetId; });
      if (preset && !editingExerciseId) {
        $("exerciseNameInput").value = preset.name;
      } else if (preset && $("exerciseNameInput").value.trim() === "") {
        $("exerciseNameInput").value = preset.name;
      }
      const kcal = NU.calcExerciseCalories(presetId, minutes, intensity, state.profile.weightKg);
      $("exerciseCaloriesInput").value = kcal;
    }
  }

  function handleExerciseSubmit(e) {
    e.preventDefault();
    const presetId = $("exercisePresetSelect").value;
    const preset = (CFG.exercisePresets || []).find(function (p) { return p.id === presetId; });
    const record = {
      id: editingExerciseId || ("e_" + Date.now()),
      date: $("exerciseDateInput").value || selectedDate,
      presetId: presetId,
      name: $("exerciseNameInput").value.trim() || (preset ? preset.name : "運動記録"),
      minutes: Math.max(1, Math.round(Number($("exerciseMinutesInput").value) || 30)),
      intensity: $("exerciseIntensitySelect").value,
      calories: Math.max(0, Math.round(Number($("exerciseCaloriesInput").value) || 0)),
      memo: $("exerciseMemoInput").value.trim()
    };

    if (editingExerciseId) {
      state.exercises = state.exercises.map(function (ex) {
        return ex.id === editingExerciseId ? record : ex;
      });
      resetExerciseForm();
      persistAndRender("運動記録を更新しました");
    } else {
      state.exercises.unshift(record);
      resetExerciseForm();
      persistAndRender("運動を記録しました");
    }
  }

  function resetExerciseForm() {
    editingExerciseId = null;
    $("exerciseDateInput").value = selectedDate;
    $("exercisePresetSelect").selectedIndex = 0;
    $("exerciseMinutesInput").value = 30;
    $("exerciseIntensitySelect").value = "normal";
    $("exerciseMemoInput").value = "";
    $("exerciseSubmitBtn").textContent = "この運動を記録する";
    $("cancelExerciseEditBtn").style.display = "none";
    handleExercisePresetOrParamChange();
  }

  function handleProfileChange() {
    state.profile = {
      gender: $("profileGender").value,
      age: Math.max(10, Math.min(110, Number($("profileAge").value) || 35)),
      heightCm: Math.max(100, Math.min(230, Number($("profileHeight").value) || 162)),
      weightKg: Math.max(25, Math.min(200, Number($("profileWeight").value) || 60)),
      activityLevel: $("profileActivity").value
    };
    handleExercisePresetOrParamChange();
    persistAndRender();
  }

  function handleGoalPlanChange() {
    state.goalPlan.goalType = $("goalTypeSelect").value;
    state.goalPlan.targetWeightKg = Math.max(30, Math.min(200, Number($("goalTargetWeight").value) || 56));
    state.goalPlan.weeks = Math.max(2, Math.min(52, Number($("goalWeeksSelect").value) || 12));
    state.goalPlan.applyToDashboard = $("goalApplyCheckbox").checked;
    persistAndRender();
  }

  function syncBodyFormsFromState() {
    $("profileGender").value = state.profile.gender;
    $("profileAge").value = state.profile.age;
    $("profileHeight").value = state.profile.heightCm;
    $("profileWeight").value = state.profile.weightKg;
    $("profileActivity").value = state.profile.activityLevel;

    $("goalTypeSelect").value = state.goalPlan.goalType;
    $("goalTargetWeight").value = state.goalPlan.targetWeightKg;
    $("goalWeeksSelect").value = state.goalPlan.weeks;
    $("goalApplyCheckbox").checked = !!state.goalPlan.applyToDashboard;
  }

  function handleImportJson(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      try {
        const parsed = JSON.parse(ev.target.result);
        state = ST.normalizeState(parsed);
        syncBodyFormsFromState();
        persistAndRender("JSONデータを復元しました");
      } catch (err) {
        alert("JSONファイルの読み込みに失敗しました：" + err.message);
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file, "UTF-8");
  }

  function handleImportCsv(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      try {
        const imported = ST.importFromCsv(ev.target.result);
        const replace = confirm(
          `食事 ${imported.meals.length}件・運動 ${imported.exercises.length}件を読み込みました。\n` +
          `「OK」＝現在の記録に追加する / 「キャンセル」＝中止`
        );
        if (replace) {
          state.meals = imported.meals.concat(state.meals);
          state.exercises = imported.exercises.concat(state.exercises);
          persistAndRender("CSVデータを追加インポートしました");
        }
      } catch (err) {
        alert("CSVの読み込みに失敗しました：" + err.message);
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file, "UTF-8");
  }

  /**
   * 全ビューを再描画する
   */
  function renderAll() {
    renderDashboard();
    renderMealTab();
    renderExerciseTab();
    renderBodySupportTab();
    renderDataSummary();
  }

  function statusToBadgeClass(status) {
    if (status === "ok") return "badge-ok";
    if (status === "warn") return "badge-warn";
    if (status === "danger") return "badge-danger";
    if (status === "info") return "badge-info";
    return "badge-neutral";
  }

  function statusToProgressClass(status) {
    if (status === "warn") return "is-warn";
    if (status === "danger") return "is-danger";
    if (status === "info") return "is-info";
    return "";
  }

  function renderAdviceItemsHtml(advices) {
    return (advices || []).map(function (a) {
      const cls = a.level === "danger"
        ? "is-danger"
        : a.level === "warn"
          ? "is-warn"
          : a.level === "info"
            ? "is-info"
            : "is-ok";
      return (
        `<div class="advice-item ${cls}">` +
        `<div class="advice-item-title">${escapeHtml(a.title)}</div>` +
        `<div>${escapeHtml(a.body)}</div>` +
        `</div>`
      );
    }).join("");
  }

  /**
   * ダッシュボード描画
   */
  function renderDashboard() {
    const evalRes = NU.evaluateNutritionAndBalance(state, selectedDate);
    const m = evalRes.day.mealTotals;
    const ex = evalRes.day.exerciseTotals;
    const t = evalRes.targets;

    $("dashTargetSourceBadge").textContent = t.sourceLabel;
    $("dashSelectedDateLabel").textContent = selectedDate;
    $("dashScoreNum").textContent = evalRes.score;
    $("dashBalanceLabel").textContent = evalRes.balanceLabel;
    $("dashBalanceBadge").className = "badge " + statusToBadgeClass(evalRes.balanceStatus);
    $("dashBalanceBadge").textContent = evalRes.balanceLabel;

    const netSign = evalRes.netDiffKcal > 0 ? "+" : "";
    $("dashBalanceSummaryText").textContent =
      `摂取 ${m.calories}kcal − 運動消費 ${ex.calories}kcal（目標目安との差：${netSign}${evalRes.netDiffKcal}kcal）`;

    // 4つの主要KPIカード（カロリー・塩分・油[脂質]・糖[糖質]）
    const kpiDefs = [
      {
        label: "摂取カロリー",
        value: m.calories,
        unit: "kcal",
        sub: `目標 ${t.calories} kcal / 運動消費 ${ex.calories} kcal`,
        pct: Math.min(100, Math.round((m.calories / Math.max(1, t.calories)) * 100)),
        st: evalRes.statuses.calories
      },
      {
        label: "塩分",
        value: m.salt.toFixed(1),
        unit: "g",
        sub: `1日上限目安 ${t.saltMax} g 未満`,
        pct: Math.min(100, Math.round((m.salt / Math.max(1, t.saltMax)) * 100)),
        st: evalRes.statuses.salt
      },
      {
        label: "油（脂質）",
        value: m.fat.toFixed(1),
        unit: "g",
        sub: `目安 ${t.fatMin}〜${t.fatMax} g`,
        pct: Math.min(100, Math.round((m.fat / Math.max(1, t.fatMax)) * 100)),
        st: evalRes.statuses.fat
      },
      {
        label: "糖（糖質）",
        value: m.carbs.toFixed(1),
        unit: "g",
        sub: `目安 ${t.carbsMin}〜${t.carbsMax} g`,
        pct: Math.min(100, Math.round((m.carbs / Math.max(1, t.carbsMax)) * 100)),
        st: evalRes.statuses.carbs
      }
    ];

    $("dashKpiGrid").innerHTML = kpiDefs.map(function (k) {
      return (
        `<div class="kpi-card">` +
        `<div class="kpi-label"><span>${k.label}</span><span class="badge ${statusToBadgeClass(k.st.status)}">${escapeHtml(k.st.label)}</span></div>` +
        `<div class="kpi-value">${k.value}<span class="kpi-unit">${k.unit}</span></div>` +
        `<div class="progress-track"><div class="progress-fill ${statusToProgressClass(k.st.status)}" style="width:${k.pct}%"></div></div>` +
        `<div class="kpi-sub">${escapeHtml(k.sub)}</div>` +
        `</div>`
      );
    }).join("");

    // 運動ミニKPI
    const exPct = Math.min(100, Math.round((ex.calories / Math.max(1, t.exerciseCalories)) * 100));
    $("dashExerciseSummary").innerHTML =
      `<strong>${ex.calories} kcal</strong>（${ex.minutes}分 / ${evalRes.day.exercises.length}件）` +
      ` ／ 目標 ${t.exerciseCalories} kcal（達成率 ${exPct}%）`;

    // アドバイス
    $("dashAdviceList").innerHTML = renderAdviceItemsHtml(evalRes.advices);

    // 期間ボタン状態
    document.querySelectorAll("[data-dash-period]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-dash-period") === dashboardPeriod);
    });

    renderDashboardChartAndTable();
  }

  function renderDashboardChartAndTable() {
    const agg = NU.aggregatePeriod(state, selectedDate, dashboardPeriod);
    const targets = NU.getActiveDailyTargets(state);

    CH.renderPeriodChart($("dashboardChartContainer"), agg, dashboardMetric, targets);

    const periodNames = { day: "日（時間帯別）", week: "週（直近7日間）", month: "月（日別）", year: "年（月別）" };
    $("dashAggSummary").innerHTML =
      `<span>期間：<strong>${periodNames[dashboardPeriod]}</strong></span>` +
      `<span>摂取合計：<strong>${agg.totals.intakeKcal} kcal</strong></span>` +
      `<span>運動消費：<strong>${agg.totals.burnKcal} kcal</strong>（${agg.totals.exerciseMinutes}分）</span>` +
      `<span>塩分：<strong>${agg.totals.salt}g</strong></span>` +
      `<span>脂質：<strong>${agg.totals.fat}g</strong></span>` +
      `<span>糖質：<strong>${agg.totals.carbs}g</strong></span>`;

    const tbody = $("dashboardPeriodTableBody");
    tbody.innerHTML = agg.buckets.map(function (b) {
      const hasData = b.intakeKcal > 0 || b.burnKcal > 0;
      if (!hasData && dashboardPeriod === "month") return ""; // 月表は記録がある日を中心にすっきり表示
      const net = b.intakeKcal - b.burnKcal;
      return (
        `<tr>` +
        `<td><strong>${escapeHtml(b.label)}</strong></td>` +
        `<td class="num">${b.intakeKcal} kcal</td>` +
        `<td class="num">${b.salt.toFixed(1)} g</td>` +
        `<td class="num">${b.fat.toFixed(1)} g</td>` +
        `<td class="num">${b.carbs.toFixed(1)} g</td>` +
        `<td class="num">${b.burnKcal} kcal (${b.exerciseMinutes}分)</td>` +
        `<td class="num">${net >= 0 ? "+" : ""}${net} kcal</td>` +
        `</tr>`
      );
    }).join("") || '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">この期間の記録はまだありません。</td></tr>';
  }

  /**
   * 食事タブ描画
   */
  function renderMealTab() {
    const evalRes = NU.evaluateNutritionAndBalance(state, selectedDate);
    $("mealTabAdviceList").innerHTML = renderAdviceItemsHtml(evalRes.advices);
    renderMealList();
  }

  function renderMealList() {
    const listEl = $("mealRecordList");
    const items = (state.meals || []).filter(function (m) {
      return mealFilterMode === "all" ? true : m.date === selectedDate;
    });

    if (items.length === 0) {
      listEl.innerHTML = '<div class="empty-state">表示対象の食事記録がありません。左のフォームから料理を追加してください。</div>';
      return;
    }

    listEl.innerHTML = items.map(function (m) {
      const thumb = m.photo
        ? `<img class="record-thumb" src="${m.photo}" alt="${escapeHtml(m.name)}">`
        : `<div class="record-thumb" style="display:grid;place-items:center;color:var(--text-muted);font-size:11px;">写真なし</div>`;
      return (
        `<div class="record-card">` +
        thumb +
        `<div class="record-body">` +
        `<div class="record-title-row">` +
        `<div><span class="badge badge-neutral">${escapeHtml(m.date)} / ${escapeHtml(m.mealType)}</span> <span class="record-title">${escapeHtml(m.name)}</span></div>` +
        `<div class="btn-group">` +
        `<button type="button" class="btn btn-outline btn-sm" data-meal-edit="${escapeHtml(m.id)}">編集</button>` +
        `<button type="button" class="btn btn-danger-outline btn-sm" data-meal-del="${escapeHtml(m.id)}">削除</button>` +
        `</div></div>` +
        `<div class="nutrient-pills">` +
        `<span class="nutrient-pill"><strong>${m.calories}</strong> kcal</span>` +
        `<span class="nutrient-pill">塩分 <strong>${Number(m.salt).toFixed(1)}</strong> g</span>` +
        `<span class="nutrient-pill">油(脂質) <strong>${Number(m.fat).toFixed(1)}</strong> g</span>` +
        `<span class="nutrient-pill">糖(糖質) <strong>${Number(m.carbs).toFixed(1)}</strong> g</span>` +
        `</div>` +
        (m.memo ? `<div class="form-hint" style="margin-top:6px;">メモ：${escapeHtml(m.memo)}</div>` : "") +
        `</div></div>`
      );
    }).join("");

    listEl.querySelectorAll("[data-meal-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-meal-edit");
        const target = state.meals.find(function (x) { return x.id === id; });
        if (!target) return;
        editingMealId = id;
        $("mealDateInput").value = target.date;
        $("mealTypeSelect").value = target.mealType;
        $("mealNameInput").value = target.name;
        $("mealCaloriesInput").value = target.calories;
        $("mealSaltInput").value = target.salt;
        $("mealFatInput").value = target.fat;
        $("mealCarbsInput").value = target.carbs;
        $("mealMemoInput").value = target.memo || "";
        currentMealPhoto = target.photo || "";
        currentPresetBase = {
          calories: target.calories,
          salt: target.salt,
          fat: target.fat,
          carbs: target.carbs
        };
        updatePhotoPreviewUI();
        $("mealSubmitBtn").textContent = "変更を保存する";
        $("cancelMealEditBtn").style.display = "inline-flex";
        $("mealNameInput").focus();
      });
    });

    listEl.querySelectorAll("[data-meal-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-meal-del");
        state.meals = state.meals.filter(function (x) { return x.id !== id; });
        if (editingMealId === id) resetMealForm();
        persistAndRender("食事記録を削除しました");
      });
    });
  }

  /**
   * 運動タブ描画
   */
  function renderExerciseTab() {
    const exEval = NU.evaluateExerciseStatus(state, selectedDate);
    const badgeEl = $("exerciseStatusBadge");
    badgeEl.className = "badge " + statusToBadgeClass(exEval.statusType);
    badgeEl.textContent = exEval.statusLabel;

    $("exerciseDayProgressLabel").textContent =
      `今日：${exEval.dayCalories} kcal / 目標 ${exEval.targetCalories} kcal（${exEval.achievementPct}%）`;
    $("exerciseWeekSummaryLabel").textContent =
      `直近7日間：${exEval.weekDaysActive}日 / ${exEval.weekTotalMinutes}分（${exEval.weekTotalKcal}kcal）`;

    const fillEl = $("exerciseProgressFill");
    fillEl.style.width = `${Math.min(100, exEval.achievementPct)}%`;
    fillEl.className = "progress-fill " + statusToProgressClass(exEval.statusType);

    $("exerciseDayDetailHint").textContent =
      `対象日（${selectedDate}）の運動時間：${exEval.dayMinutes}分`;
    $("exerciseAdviceList").innerHTML = renderAdviceItemsHtml(exEval.advices);

    document.querySelectorAll("[data-ex-period]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-ex-period") === exercisePeriod);
    });

    const agg = NU.aggregatePeriod(state, selectedDate, exercisePeriod);
    const targets = NU.getActiveDailyTargets(state);
    CH.renderPeriodChart($("exerciseChartContainer"), agg, "exercise", targets);

    $("exerciseAggSummary").innerHTML =
      `<span>合計消費：<strong>${agg.totals.burnKcal} kcal</strong></span>` +
      `<span>合計時間：<strong>${agg.totals.exerciseMinutes} 分</strong></span>` +
      `<span>運動回数：<strong>${agg.totals.exerciseCount} 回</strong></span>`;

    renderExerciseList();
  }

  function renderExerciseList() {
    const listEl = $("exerciseRecordList");
    const items = (state.exercises || []).filter(function (ex) {
      return exerciseFilterMode === "all" ? true : ex.date === selectedDate;
    });

    if (items.length === 0) {
      listEl.innerHTML = '<div class="empty-state">表示対象の運動記録がありません。左のフォームから運動を登録してください。</div>';
      return;
    }

    const intenMap = { light: "軽め", normal: "ふつう", hard: "きつめ" };
    listEl.innerHTML = items.map(function (ex) {
      return (
        `<div class="record-card">` +
        `<div class="record-body">` +
        `<div class="record-title-row">` +
        `<div><span class="badge badge-neutral">${escapeHtml(ex.date)}</span> <span class="record-title">${escapeHtml(ex.name)}</span></div>` +
        `<div class="btn-group">` +
        `<button type="button" class="btn btn-outline btn-sm" data-ex-edit="${escapeHtml(ex.id)}">編集</button>` +
        `<button type="button" class="btn btn-danger-outline btn-sm" data-ex-del="${escapeHtml(ex.id)}">削除</button>` +
        `</div></div>` +
        `<div class="nutrient-pills">` +
        `<span class="nutrient-pill">時間 <strong>${ex.minutes}</strong> 分</span>` +
        `<span class="nutrient-pill">強度 <strong>${intenMap[ex.intensity] || "ふつう"}</strong></span>` +
        `<span class="nutrient-pill">消費 <strong>${ex.calories}</strong> kcal</span>` +
        `</div>` +
        (ex.memo ? `<div class="form-hint" style="margin-top:6px;">メモ：${escapeHtml(ex.memo)}</div>` : "") +
        `</div></div>`
      );
    }).join("");

    listEl.querySelectorAll("[data-ex-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-ex-edit");
        const target = state.exercises.find(function (x) { return x.id === id; });
        if (!target) return;
        editingExerciseId = id;
        $("exerciseDateInput").value = target.date;
        $("exercisePresetSelect").value = target.presetId || "custom";
        $("exerciseNameInput").value = target.name;
        $("exerciseMinutesInput").value = target.minutes;
        $("exerciseIntensitySelect").value = target.intensity || "normal";
        $("exerciseCaloriesInput").value = target.calories;
        $("exerciseMemoInput").value = target.memo || "";
        $("exerciseSubmitBtn").textContent = "変更を保存する";
        $("cancelExerciseEditBtn").style.display = "inline-flex";
      });
    });

    listEl.querySelectorAll("[data-ex-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-ex-del");
        state.exercises = state.exercises.filter(function (x) { return x.id !== id; });
        if (editingExerciseId === id) resetExerciseForm();
        persistAndRender("運動記録を削除しました");
      });
    });
  }

  /**
   * 体型サポート（A・B 両対応）描画
   */
  function renderBodySupportTab() {
    const mode = state.goalPlan.mode === "B" ? "B" : "A";
    document.querySelectorAll("[data-body-mode]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-body-mode") === mode);
    });
    $("bodySupportModeA").style.display = mode === "A" ? "block" : "none";
    $("bodySupportModeB").style.display = mode === "B" ? "block" : "none";

    // A: 理想体重・BMI目安
    const supA = NU.calcBodySupportA(state.profile);
    $("bmiCurrentNum").textContent = supA.bmi.toFixed(1);
    $("bmiCategoryBadge").className = "badge " + statusToBadgeClass(supA.bmiStatus);
    $("bmiCategoryBadge").textContent = supA.bmiCategory;
    $("bmiHealthyRangeText").textContent =
      `標準体重(BMI 22)：${supA.standardWeight} kg ／ 普通体重の範囲：${supA.healthyMin}〜${supA.healthyMax} kg`;

    const diffStr = supA.diffToStandard >= 0 ? `+${supA.diffToStandard}` : `${supA.diffToStandard}`;
    $("bodyAValuesGrid").innerHTML =
      `<div class="kpi-card"><div class="kpi-label">標準体重（BMI 22）</div><div class="kpi-value">${supA.standardWeight}<span class="kpi-unit">kg</span></div><div class="kpi-sub">現在の体重との差：${diffStr} kg</div></div>` +
      `<div class="kpi-card"><div class="kpi-label">美容・引き締め目安（BMI 20）</div><div class="kpi-value">${supA.beautyWeight}<span class="kpi-unit">kg</span></div><div class="kpi-sub">スリム体型の参考例（BMI 18.5: ${supA.cinderellaWeight}kg）</div></div>` +
      `<div class="kpi-card"><div class="kpi-label">年齢に応じた目標BMI目安</div><div class="kpi-value">${supA.ageTargetBmiRange}</div><div class="kpi-sub">推定基礎代謝 ${supA.bmr} kcal / 維持目安 ${supA.maintenanceKcal} kcal</div></div>`;

    // B: 目標体型プラン
    const supB = NU.calcBodySupportB(state.profile, state.goalPlan);
    const diffPlanStr = supB.diffKg >= 0 ? `+${supB.diffKg}` : `${supB.diffKg}`;
    $("bodyBPlanResult").innerHTML =
      `<div class="advice-item is-ok" style="margin-bottom:14px;">` +
      `<div class="advice-item-title">選択プラン：${escapeHtml(supB.planLabel)}（目標体重 ${supB.targetWeight}kg / 現在との差 ${diffPlanStr}kg / ${supB.weeks}週間）</div>` +
      `<div>${escapeHtml(supB.description)}</div>` +
      `</div>` +
      (supB.paceWarning ? `<div class="advice-item is-warn" style="margin-bottom:14px;"><div class="advice-item-title">ペースのご注意</div><div>${escapeHtml(supB.paceWarning)}</div></div>` : "") +
      `<div class="grid-2">` +
      `<div class="kpi-card"><div class="kpi-label">1日の食事目安</div>` +
      `<div class="kpi-value">${supB.targetCalories}<span class="kpi-unit">kcal / 日</span></div>` +
      `<div class="kpi-sub">塩分 ${supB.saltMax}g未満 ／ 油(脂質) ${supB.fatMin}〜${supB.fatMax}g ／ 糖(糖質) ${supB.carbsMin}〜${supB.carbsMax}g</div></div>` +
      `<div class="kpi-card"><div class="kpi-label">1日の運動量目安</div>` +
      `<div class="kpi-value">${supB.exerciseTargetKcal}<span class="kpi-unit">kcal / 日</span></div>` +
      `<div class="kpi-sub">おすすめ例：${escapeHtml(supB.exerciseMenuExample)}</div></div>` +
      `</div>`;
  }

  function renderDataSummary() {
    $("dataCountSummary").textContent =
      `現在の保存件数：食事記録 ${(state.meals || []).length}件 ／ 運動記録 ${(state.exercises || []).length}件`;
  }

  global.addEventListener("DOMContentLoaded", init);
})(window);
