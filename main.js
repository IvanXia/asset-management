// 简化版：在浏览器中实现核心模型 & 服务

const AssetType = {
  RealEstate: "real_estate",
  Cash: "cash",
  Stock: "stock",
  Gold: "gold",
  Other: "other",
};

const pastelColors = {
  realEstate: "#A5C9CA",
  cash: "#FFE6BA",
  stock: "#B5C7F2",
  gold: "#F4D19B",
  other: "#E3C8E8",
  debt: "#F5B7B1",
  netWorth: "#CFE4CF",
};

function calcTotalAssets(state) {
  return state.assets.reduce((sum, a) => sum + (Number(a.value) || 0), 0);
}

function calcTotalLiabilities(state) {
  return state.liabilities.reduce((sum, l) => sum + (Number(l.value) || 0), 0);
}

function calcNetWorth(state) {
  return calcTotalAssets(state) - calcTotalLiabilities(state);
}

function calcDebtRatio(state) {
  const totalAssets = calcTotalAssets(state);
  if (totalAssets <= 0) return 0;
  return calcTotalLiabilities(state) / totalAssets;
}

function calcRequiredNetWorthForChill(state) {
  const goal = state.chillGoal;
  if (!goal || !goal.expectedReturnRate || goal.expectedReturnRate <= 0) {
    return undefined;
  }
  const yearlyPassiveIncome = (goal.targetPassiveIncome || 0) * 12;
  return yearlyPassiveIncome / goal.expectedReturnRate;
}

function calcChillProgress(state) {
  const required = calcRequiredNetWorthForChill(state);
  if (required === undefined) return undefined;
  const netWorth = calcNetWorth(state);
  if (required <= 0) return 1;
  return netWorth / required;
}

function buildAssetStructurePie(state) {
  const sums = {
    [AssetType.RealEstate]: 0,
    [AssetType.Cash]: 0,
    [AssetType.Stock]: 0,
    [AssetType.Gold]: 0,
    [AssetType.Other]: 0,
  };

  state.assets.forEach((asset) => {
    const v = Number(asset.value) || 0;
    sums[asset.type] += v;
  });

  const slices = [];
  if (sums[AssetType.RealEstate] > 0) {
    slices.push({
      label: "地产",
      value: sums[AssetType.RealEstate],
      color: pastelColors.realEstate,
    });
  }
  if (sums[AssetType.Cash] > 0) {
    slices.push({
      label: "现金",
      value: sums[AssetType.Cash],
      color: pastelColors.cash,
    });
  }
  if (sums[AssetType.Stock] > 0) {
    slices.push({
      label: "股票",
      value: sums[AssetType.Stock],
      color: pastelColors.stock,
    });
  }
  if (sums[AssetType.Gold] > 0) {
    slices.push({
      label: "黄金",
      value: sums[AssetType.Gold],
      color: pastelColors.gold,
    });
  }
  if (sums[AssetType.Other] > 0) {
    slices.push({
      label: "其他",
      value: sums[AssetType.Other],
      color: pastelColors.other,
    });
  }
  return slices;
}

function buildDebtVsNetWorthPie(state) {
  const liabilities = calcTotalLiabilities(state);
  const netWorth = calcNetWorth(state);
  const slices = [];
  if (netWorth > 0) {
    slices.push({
      label: "净资产",
      value: netWorth,
      color: pastelColors.netWorth,
    });
  }
  if (liabilities > 0) {
    slices.push({
      label: "负债",
      value: liabilities,
      color: pastelColors.debt,
    });
  }
  return slices;
}

// 简单状态：本地存储 + 内存
const STORAGE_KEY = "family_finance_state_v1";

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        baseCurrency: "CNY",
        assets: [
          {
            id: "a1",
            name: "自住房",
            type: AssetType.RealEstate,
            value: 1500000,
          },
          { id: "a2", name: "现金与存款", type: AssetType.Cash, value: 200000 },
          { id: "a3", name: "指数基金", type: AssetType.Stock, value: 120000 },
        ],
        liabilities: [
          { id: "l1", name: "房贷", value: 600000 },
          { id: "l2", name: "车贷", value: 80000 },
        ],
        chillGoal: {
          id: "g1",
          name: "基本躺平",
          targetPassiveIncome: 8000,
          expectedReturnRate: 0.035,
        },
      };
    }
    const parsed = JSON.parse(raw);
    return {
      baseCurrency: parsed.baseCurrency || "CNY",
      assets: parsed.assets || [],
      liabilities: parsed.liabilities || [],
      chillGoal: parsed.chillGoal || undefined,
    };
  } catch {
    return {
      baseCurrency: "CNY",
      assets: [],
      liabilities: [],
      chillGoal: undefined,
    };
  }
}

let state = loadInitialState();

function persist() {
  const toSave = {
    baseCurrency: state.baseCurrency,
    assets: state.assets,
    liabilities: state.liabilities,
    chillGoal: state.chillGoal,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
}

// 等待 DOM 渲染完成后再绑定事件，避免某些浏览器下按钮找不到的问题
window.addEventListener("DOMContentLoaded", () => {
  // UI 绑定
  const baseCurrencyEl = document.getElementById("baseCurrency");
  const assetListEl = document.getElementById("assetList");
  const liabilityListEl = document.getElementById("liabilityList");
  const addAssetBtn = document.getElementById("addAssetBtn");
  const addLiabilityBtn = document.getElementById("addLiabilityBtn");

  const goalNameEl = document.getElementById("goalName");
  const goalPassiveIncomeEl = document.getElementById("goalPassiveIncome");
  const goalReturnRateEl = document.getElementById("goalReturnRate");
  const goalCurrencyLabelEl = document.getElementById("goalCurrencyLabel");

  const totalAssetsEl = document.getElementById("totalAssets");
  const totalLiabilitiesEl = document.getElementById("totalLiabilities");
  const netWorthEl = document.getElementById("netWorth");
  const debtRatioEl = document.getElementById("debtRatio");
  const chillProgressEl = document.getElementById("chillProgress");

  const assetPieCanvas = document.getElementById("assetPie");
  const debtPieCanvas = document.getElementById("debtPie");

  if (!assetPieCanvas || !debtPieCanvas) {
    console.error("找不到饼图 canvas 元素");
    return;
  }

  const assetPieCtx = assetPieCanvas.getContext("2d");
  const debtPieCtx = debtPieCanvas.getContext("2d");

  let assetPieChart = null;
  let debtPieChart = null;

  function formatCurrency(amount) {
  const n = Number(amount) || 0;
  const abs = Math.abs(n);
  const unit = state.baseCurrency === "CNY" ? "¥" : state.baseCurrency;
  let display = "";
  if (abs >= 100000000) {
    display = (n / 100000000).toFixed(2) + " 亿";
  } else if (abs >= 10000) {
    display = (n / 10000).toFixed(2) + " 万";
  } else {
    display = n.toFixed(0);
  }
  return unit + " " + display;
  }

  function formatPercent(value) {
  const v = Number(value) || 0;
  return (v * 100).toFixed(1) + "%";
  }

  function renderAssetList() {
    assetListEl.innerHTML = "";
    state.assets.forEach((asset) => {
      const card = document.createElement("div");
      card.className = "item-card";

      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.value = asset.name || "";
      nameInput.placeholder = "名称";
      nameInput.addEventListener("input", () => {
        asset.name = nameInput.value;
        persist();
      });

      const typeSelect = document.createElement("select");
      [
        { v: AssetType.RealEstate, label: "地产" },
        { v: AssetType.Cash, label: "现金" },
        { v: AssetType.Stock, label: "股票" },
        { v: AssetType.Gold, label: "黄金" },
        { v: AssetType.Other, label: "其他" },
      ].forEach((opt) => {
        const o = document.createElement("option");
        o.value = opt.v;
        o.textContent = opt.label;
        typeSelect.appendChild(o);
      });
      typeSelect.value = asset.type || AssetType.Other;
      typeSelect.addEventListener("change", () => {
        asset.type = typeSelect.value;
        persist();
        refreshAll();
      });

      const valueInput = document.createElement("input");
      valueInput.type = "number";
      valueInput.className = "amount-input";
      valueInput.value = asset.value || "";
      valueInput.placeholder = "金额";
      valueInput.addEventListener("input", () => {
        asset.value = Number(valueInput.value) || 0;
        persist();
        refreshAll();
      });

      const delBtn = document.createElement("button");
      delBtn.className = "btn small delete-btn";
      delBtn.textContent = "删";
      delBtn.addEventListener("click", () => {
        state.assets = state.assets.filter((a) => a !== asset);
        persist();
        renderAssetList();
        refreshAll();
      });

      card.appendChild(nameInput);
      card.appendChild(typeSelect);
      card.appendChild(valueInput);
      card.appendChild(delBtn);

      assetListEl.appendChild(card);
    });
  }

  function renderLiabilityList() {
    liabilityListEl.innerHTML = "";
    state.liabilities.forEach((item) => {
      const card = document.createElement("div");
      card.className = "item-card";

      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.value = item.name || "";
      nameInput.placeholder = "名称";
      nameInput.addEventListener("input", () => {
        item.name = nameInput.value;
        persist();
      });

      const placeholder = document.createElement("span");
      placeholder.style.fontSize = "12px";
      placeholder.style.color = "#8c8575";
      placeholder.textContent = "负债";

      const valueInput = document.createElement("input");
      valueInput.type = "number";
      valueInput.className = "amount-input";
      valueInput.value = item.value || "";
      valueInput.placeholder = "金额";
      valueInput.addEventListener("input", () => {
        item.value = Number(valueInput.value) || 0;
        persist();
        refreshAll();
      });

      const delBtn = document.createElement("button");
      delBtn.className = "btn small delete-btn";
      delBtn.textContent = "删";
      delBtn.addEventListener("click", () => {
        state.liabilities = state.liabilities.filter((l) => l !== item);
        persist();
        renderLiabilityList();
        refreshAll();
      });

      card.appendChild(nameInput);
      card.appendChild(placeholder);
      card.appendChild(valueInput);
      card.appendChild(delBtn);

      liabilityListEl.appendChild(card);
    });
  }

  function updateSummary() {
    const totalAssets = calcTotalAssets(state);
    const totalLiabilities = calcTotalLiabilities(state);
    const netWorth = calcNetWorth(state);
    const debtRatio = calcDebtRatio(state);
    const chillProgress = calcChillProgress(state);

    totalAssetsEl.textContent = formatCurrency(totalAssets);
    totalLiabilitiesEl.textContent = formatCurrency(totalLiabilities);
    netWorthEl.textContent = formatCurrency(netWorth);
    debtRatioEl.textContent =
      totalAssets > 0 ? formatPercent(debtRatio) : "-";
    chillProgressEl.textContent =
      chillProgress === undefined ? "-" : formatPercent(chillProgress);
  }

  function updateCharts() {
    const assetSlices = buildAssetStructurePie(state);
    const debtSlices = buildDebtVsNetWorthPie(state);

    if (assetPieChart) assetPieChart.destroy();
    if (debtPieChart) debtPieChart.destroy();

    assetPieChart = new Chart(assetPieCtx, {
      type: "pie",
      data: {
        labels: assetSlices.map((s) => s.label),
        datasets: [
          {
            data: assetSlices.map((s) => s.value),
            backgroundColor: assetSlices.map((s) => s.color),
            borderColor: "#ffffff",
            borderWidth: 1,
          },
        ],
      },
      options: {
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              boxWidth: 10,
              boxHeight: 10,
            },
          },
        },
      },
    });

    debtPieChart = new Chart(debtPieCtx, {
      type: "pie",
      data: {
        labels: debtSlices.map((s) => s.label),
        datasets: [
          {
            data: debtSlices.map((s) => s.value),
            backgroundColor: debtSlices.map((s) => s.color),
            borderColor: "#ffffff",
            borderWidth: 1,
          },
        ],
      },
      options: {
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              boxWidth: 10,
              boxHeight: 10,
            },
          },
        },
      },
    });
  }

  function refreshAll() {
    updateSummary();
    updateCharts();
  }

  // 初始化表单值
  function initForm() {
    baseCurrencyEl.value = state.baseCurrency || "CNY";
    goalCurrencyLabelEl.textContent = (state.baseCurrency || "CNY") + " / 月";

    if (state.chillGoal) {
      goalNameEl.value = state.chillGoal.name || "";
      goalPassiveIncomeEl.value = state.chillGoal.targetPassiveIncome || "";
      goalReturnRateEl.value =
        state.chillGoal.expectedReturnRate != null
          ? (state.chillGoal.expectedReturnRate * 100).toString()
          : "";
    }
  }

  // 事件绑定
  baseCurrencyEl.addEventListener("change", () => {
    state.baseCurrency = baseCurrencyEl.value;
    goalCurrencyLabelEl.textContent = state.baseCurrency + " / 月";
    persist();
    refreshAll();
  });

  goalNameEl.addEventListener("input", () => {
    if (!state.chillGoal) {
      state.chillGoal = {
        id: "goal",
        name: "",
        targetPassiveIncome: 0,
        expectedReturnRate: 0.03,
      };
    }
    state.chillGoal.name = goalNameEl.value;
    persist();
  });

  goalPassiveIncomeEl.addEventListener("input", () => {
    const v = Number(goalPassiveIncomeEl.value) || 0;
    if (!state.chillGoal) {
      state.chillGoal = {
        id: "goal",
        name: goalNameEl.value || "躺平目标",
        targetPassiveIncome: v,
        expectedReturnRate: 0.03,
      };
    } else {
      state.chillGoal.targetPassiveIncome = v;
    }
    persist();
    refreshAll();
  });

  goalReturnRateEl.addEventListener("input", () => {
    const v = Number(goalReturnRateEl.value) || 0;
    const rate = v / 100;
    if (!state.chillGoal) {
      state.chillGoal = {
        id: "goal",
        name: goalNameEl.value || "躺平目标",
        targetPassiveIncome: Number(goalPassiveIncomeEl.value) || 0,
        expectedReturnRate: rate,
      };
    } else {
      state.chillGoal.expectedReturnRate = rate;
    }
    persist();
    refreshAll();
  });

  addAssetBtn.addEventListener("click", () => {
    const id = "a_" + Date.now();
    state.assets.push({
      id,
      name: "",
      type: AssetType.Cash,
      value: 0,
    });
    persist();
    renderAssetList();
    refreshAll();
  });

  addLiabilityBtn.addEventListener("click", () => {
    const id = "l_" + Date.now();
    state.liabilities.push({
      id,
      name: "",
      value: 0,
    });
    persist();
    renderLiabilityList();
    refreshAll();
  });

  // 页面初始化
  initForm();
  renderAssetList();
  renderLiabilityList();
  refreshAll();
});

