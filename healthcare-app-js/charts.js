/**
 * ============================================================================
 * レスポンシブ SVG チャート描画 (charts.js)
 * ============================================================================
 * 外部チャートライブラリを使わず、純粋なSVGでグラフを描画します。
 * 文字コード：UTF-8（BOMなし）
 * ============================================================================
 */
(function (global) {
  "use strict";

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * 期間別集計データから比較棒グラフSVGを生成してコンテナに描画する
   * @param {HTMLElement} container
   * @param {Object} aggData - aggregatePeriod の戻り値
   * @param {string} metric - "calories" | "salt" | "fat" | "carbs" | "exercise"
   * @param {Object} targets - getActiveDailyTargets の戻り値
   */
  function renderPeriodChart(container, aggData, metric, targets) {
    if (!container) return;
    const buckets = (aggData && aggData.buckets) || [];
    if (buckets.length === 0) {
      container.innerHTML = '<div class="empty-state">表示するデータがありません。</div>';
      return;
    }

    const width = Math.max(640, buckets.length * (aggData.period === "month" ? 26 : 62));
    const height = 250;
    const pad = { top: 24, right: 20, bottom: 38, left: 54 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    // 指標ごとの最大値とガイドラインを算出
    let maxVal = 10;
    let guideVal = null;
    let unit = "kcal";

    if (metric === "calories") {
      unit = "kcal";
      buckets.forEach(function (b) {
        maxVal = Math.max(maxVal, b.intakeKcal, b.burnKcal);
      });
      if (aggData.period === "week" || aggData.period === "month") {
        guideVal = targets ? targets.calories : 2000;
        maxVal = Math.max(maxVal, guideVal);
      }
    } else if (metric === "exercise") {
      unit = "kcal";
      buckets.forEach(function (b) { maxVal = Math.max(maxVal, b.burnKcal); });
      if (aggData.period === "week" || aggData.period === "month") {
        guideVal = targets ? targets.exerciseCalories : 250;
        maxVal = Math.max(maxVal, guideVal);
      }
    } else if (metric === "salt") {
      unit = "g";
      buckets.forEach(function (b) { maxVal = Math.max(maxVal, b.salt); });
      if (aggData.period === "week" || aggData.period === "month") {
        guideVal = targets ? targets.saltMax : 7.0;
        maxVal = Math.max(maxVal, guideVal);
      }
    } else if (metric === "fat") {
      unit = "g";
      buckets.forEach(function (b) { maxVal = Math.max(maxVal, b.fat); });
      if (aggData.period === "week" || aggData.period === "month") {
        guideVal = targets ? targets.fatMax : 65;
        maxVal = Math.max(maxVal, guideVal);
      }
    } else if (metric === "carbs") {
      unit = "g";
      buckets.forEach(function (b) { maxVal = Math.max(maxVal, b.carbs); });
      if (aggData.period === "week" || aggData.period === "month") {
        guideVal = targets ? targets.carbsMax : 290;
        maxVal = Math.max(maxVal, guideVal);
      }
    }

    maxVal = maxVal * 1.15;
    const stepCount = 4;

    const svgParts = [];
    svgParts.push(
      `<svg viewBox="0 0 ${width} ${height}" width="100%" style="min-width:${Math.min(width, 640)}px;max-height:270px;display:block;" role="img" aria-label="集計グラフ">`
    );

    // 水平グリッド線とY軸目盛り
    for (let i = 0; i <= stepCount; i++) {
      const ratio = i / stepCount;
      const y = pad.top + plotH - ratio * plotH;
      const tickVal = maxVal * ratio;
      const tickLabel = metric === "salt" ? tickVal.toFixed(1) : Math.round(tickVal);
      svgParts.push(
        `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}" stroke="#efe2e6" stroke-width="1"/>`
      );
      svgParts.push(
        `<text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#7a636c">${tickLabel}</text>`
      );
    }

    // 単位ラベル
    svgParts.push(
      `<text x="${pad.left - 8}" y="${pad.top - 8}" text-anchor="end" font-size="11" fill="#7a636c">(${unit})</text>`
    );

    // 1日目標ガイドライン
    if (guideVal !== null && guideVal > 0) {
      const gy = pad.top + plotH - (guideVal / maxVal) * plotH;
      svgParts.push(
        `<line x1="${pad.left}" y1="${gy.toFixed(1)}" x2="${width - pad.right}" y2="${gy.toFixed(1)}" stroke="#e08a6d" stroke-width="1.5" stroke-dasharray="5,4"/>`
      );
      svgParts.push(
        `<text x="${width - pad.right}" y="${(gy - 5).toFixed(1)}" text-anchor="end" font-size="10" font-weight="bold" fill="#c96f52">1日目安 ${guideVal}${unit}</text>`
      );
    }

    // 棒グラフ描画
    const slotW = plotW / buckets.length;
    const isDense = buckets.length > 15;

    buckets.forEach(function (b, idx) {
      const cx = pad.left + slotW * idx + slotW / 2;

      if (metric === "calories") {
        const barW = Math.max(5, Math.min(20, slotW * 0.34));
        const hIn = (b.intakeKcal / maxVal) * plotH;
        const hOut = (b.burnKcal / maxVal) * plotH;
        const yIn = pad.top + plotH - hIn;
        const yOut = pad.top + plotH - hOut;

        if (b.intakeKcal > 0) {
          svgParts.push(
            `<rect x="${(cx - barW - 1).toFixed(1)}" y="${yIn.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, hIn).toFixed(1)}" rx="4" fill="#c86d85">` +
            `<title>${escapeXml(b.label)} 摂取: ${b.intakeKcal}kcal</title></rect>`
          );
          if (!isDense) {
            svgParts.push(
              `<text x="${(cx - barW / 2 - 1).toFixed(1)}" y="${(yIn - 4).toFixed(1)}" text-anchor="middle" font-size="10" fill="#b35971">${b.intakeKcal}</text>`
            );
          }
        }
        if (b.burnKcal > 0) {
          svgParts.push(
            `<rect x="${(cx + 1).toFixed(1)}" y="${yOut.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, hOut).toFixed(1)}" rx="4" fill="#e08a6d">` +
            `<title>${escapeXml(b.label)} 消費: ${b.burnKcal}kcal</title></rect>`
          );
          if (!isDense) {
            svgParts.push(
              `<text x="${(cx + barW / 2 + 1).toFixed(1)}" y="${(yOut - 4).toFixed(1)}" text-anchor="middle" font-size="10" fill="#c96f52">${b.burnKcal}</text>`
            );
          }
        }
      } else {
        const val = metric === "exercise" ? b.burnKcal : b[metric];
        const color = metric === "exercise" ? "#e08a6d" : metric === "salt" ? "#6c8ebf" : metric === "fat" ? "#dc924a" : "#c86d85";
        const barW = Math.max(6, Math.min(28, slotW * 0.56));
        const bh = (val / maxVal) * plotH;
        const by = pad.top + plotH - bh;
        if (val > 0) {
          const disp = metric === "salt" ? val.toFixed(1) : Math.round(val);
          svgParts.push(
            `<rect x="${(cx - barW / 2).toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, bh).toFixed(1)}" rx="4" fill="${color}">` +
            `<title>${escapeXml(b.label)}: ${disp}${unit}</title></rect>`
          );
          if (!isDense) {
            svgParts.push(
              `<text x="${cx.toFixed(1)}" y="${(by - 4).toFixed(1)}" text-anchor="middle" font-size="10" fill="${color}">${disp}</text>`
            );
          }
        }
      }

      // X軸ラベル（月表示など密集時は間引き）
      const showLabel = !isDense || idx % 3 === 0 || idx === buckets.length - 1;
      if (showLabel) {
        svgParts.push(
          `<text x="${cx.toFixed(1)}" y="${height - 12}" text-anchor="middle" font-size="11" fill="#7a636c">${escapeXml(b.label)}</text>`
        );
      }
    });

    svgParts.push("</svg>");
    container.innerHTML = svgParts.join("");
  }

  global.HealthcareCharts = {
    renderPeriodChart: renderPeriodChart
  };
})(window);
