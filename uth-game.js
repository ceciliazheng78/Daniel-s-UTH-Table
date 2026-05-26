// Ultimate Texas Hold'em 单机训练版核心逻辑
// 抽象：牌、牌型评估、游戏阶段、结算与统计

const SUITS = ["♠", "♥", "♣", "♦"];
const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]; // J=11 Q=12 K=13 A=14

function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

function shuffle(deck) {
  const arr = deck.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function rankToLabel(rank) {
  if (rank === 14) return "A";
  if (rank === 13) return "K";
  if (rank === 12) return "Q";
  if (rank === 11) return "J";
  return String(rank);
}

function isRedSuit(suit) {
  return suit === "♥" || suit === "♦";
}

// 评估 7 张牌的最佳 5 张德州扑克牌型
// 返回 { category, primaryRank, kickerRanks[], name }
// category 越大牌越大：9 皇家同花顺, 8 同花顺, 7 四条, 6 葫芦, 5 同花, 4 顺子, 3 三条, 2 两对, 1 一对, 0 高牌
function evaluateHand(cards) {
  if (cards.length !== 7) {
    throw new Error("evaluateHand expects 7 cards");
  }

  const byRank = new Map();
  const bySuit = new Map();
  for (const c of cards) {
    if (!byRank.has(c.rank)) byRank.set(c.rank, []);
    byRank.get(c.rank).push(c);
    if (!bySuit.has(c.suit)) bySuit.set(c.suit, []);
    bySuit.get(c.suit).push(c);
  }

  const ranksDesc = Array.from(new Set(cards.map((c) => c.rank))).sort((a, b) => b - a);

  function getStraightRanks(ranks) {
    const uniq = Array.from(new Set(ranks)).sort((a, b) => a - b);
    const extended = uniq.slice();
    if (uniq.includes(14)) extended.unshift(1);
    let bestHigh = null;
    let run = 1;
    for (let i = 1; i < extended.length; i++) {
      if (extended[i] === extended[i - 1] + 1) {
        run++;
        if (run >= 5) {
          bestHigh = extended[i];
        }
      } else {
        run = 1;
      }
    }
    if (!bestHigh) return null;
    if (bestHigh === 5) {
      return 5;
    }
    return bestHigh;
  }

  let flushSuit = null;
  for (const [suit, cardsOfSuit] of bySuit.entries()) {
    if (cardsOfSuit.length >= 5) {
      flushSuit = suit;
      break;
    }
  }

  let straightFlushHigh = null;
  if (flushSuit) {
    const flushRanks = bySuit
      .get(flushSuit)
      .map((c) => c.rank)
      .sort((a, b) => b - a);
    straightFlushHigh = getStraightRanks(flushRanks);
  }

  if (straightFlushHigh) {
    if (straightFlushHigh === 14) {
      return {
        category: 9,
        primary: 14,
        kickers: [],
        name: "Royal Flush",
      };
    }
    return {
      category: 8,
      primary: straightFlushHigh,
      kickers: [],
      name: "Straight Flush",
    };
  }

  const rankCounts = Array.from(byRank.entries())
    .map(([rank, arr]) => ({ rank, count: arr.length }))
    .sort((a, b) => b.count - a.count || b.rank - a.rank);

  if (rankCounts[0].count === 4) {
    const fourRank = rankCounts[0].rank;
    const kicker = ranksDesc.find((r) => r !== fourRank);
    return {
      category: 7,
      primary: fourRank,
      kickers: [kicker],
      name: "Four of a Kind",
    };
  }

  const tripleRanks = rankCounts.filter((e) => e.count === 3).map((e) => e.rank);
  const pairRanks = rankCounts.filter((e) => e.count === 2).map((e) => e.rank);

  if (tripleRanks.length >= 2 || (tripleRanks.length === 1 && pairRanks.length >= 1)) {
    const mainTrip = Math.max(...tripleRanks);
    let second;
    if (tripleRanks.length >= 2) {
      second = Math.min(...tripleRanks);
    } else {
      second = Math.max(...pairRanks);
    }
    return {
      category: 6,
      primary: mainTrip,
      kickers: [second],
      name: "Full House",
    };
  }

  if (flushSuit) {
    const flushRanksDesc = bySuit
      .get(flushSuit)
      .map((c) => c.rank)
      .sort((a, b) => b - a)
      .slice(0, 5);
    return {
      category: 5,
      primary: flushRanksDesc[0],
      kickers: flushRanksDesc.slice(1),
      name: "Flush",
    };
  }

  const straightHigh = getStraightRanks(ranksDesc);
  if (straightHigh) {
    return {
      category: 4,
      primary: straightHigh,
      kickers: [],
      name: "Straight",
    };
  }

  if (tripleRanks.length >= 1) {
    const trip = tripleRanks[0];
    const kickers = ranksDesc.filter((r) => r !== trip).slice(0, 2);
    return {
      category: 3,
      primary: trip,
      kickers,
      name: "Three of a Kind",
    };
  }

  if (pairRanks.length >= 2) {
    const [highPair, lowPair] = pairRanks.slice(0, 2);
    const kicker = ranksDesc.find((r) => r !== highPair && r !== lowPair);
    return {
      category: 2,
      primary: highPair,
      kickers: [lowPair, kicker],
      name: "Two Pair",
    };
  }

  if (pairRanks.length === 1) {
    const pair = pairRanks[0];
    const kickers = ranksDesc.filter((r) => r !== pair).slice(0, 3);
    return {
      category: 1,
      primary: pair,
      kickers,
      name: "One Pair",
    };
  }

  return {
    category: 0,
    primary: ranksDesc[0],
    kickers: ranksDesc.slice(1, 5),
    name: "High Card",
  };
}

function compareHands(playerEval, dealerEval) {
  if (playerEval.category !== dealerEval.category) {
    return playerEval.category > dealerEval.category ? 1 : -1;
  }
  if (playerEval.primary !== dealerEval.primary) {
    return playerEval.primary > dealerEval.primary ? 1 : -1;
  }
  const len = Math.max(playerEval.kickers.length, dealerEval.kickers.length);
  for (let i = 0; i < len; i++) {
    const a = playerEval.kickers[i] || 0;
    const b = dealerEval.kickers[i] || 0;
    if (a !== b) {
      return a > b ? 1 : -1;
    }
  }
  return 0;
}

const PAYTABLE = {
  blind: {
    RoyalFlush: 500,
    StraightFlush: 50,
    FourOfAKind: 10,
    FullHouse: 3,
    Flush: 1.5,
    Straight: 1,
  },
  trips: {
    RoyalFlush: 50,
    StraightFlush: 40,
    FourOfAKind: 30,
    FullHouse: 9,
    Flush: 7,
    Straight: 4,
    Trips: 3,
  },
};

function toKeyFromEval(ev) {
  switch (ev.category) {
    case 9:
      return "RoyalFlush";
    case 8:
      return "StraightFlush";
    case 7:
      return "FourOfAKind";
    case 6:
      return "FullHouse";
    case 5:
      return "Flush";
    case 4:
      return "Straight";
    case 3:
      return "Trips";
    default:
      return null;
  }
}

function doesDealerQualify(evalResult) {
  return evalResult.category >= 1;
}

const Phase = {
  BETTING: "betting",
  PREFLOP: "preflop",
  FLOP: "flop",
  RIVER: "river",
  SHOWDOWN: "showdown",
  SETTLED: "settled",
};

const GameState = {
  bankroll: 1000,
  phase: Phase.BETTING,
  deck: [],
  playerHand: [],
  dealerHand: [],
  board: [],
  revealedBoardCount: 0,
  bets: {
    ante: 0,
    blind: 0,
    play: 0,
    trips: 0,
  },
  stats: {
    hands: 0,
    wins: 0,
    pushes: 0,
    losses: 0,
    net: 0,
  },
  lastDelta: 0,
  autoTrips: true,
  resolved: null,
};

function startHand(anteAmount, enableTrips) {
  if (GameState.phase !== Phase.BETTING) return;
  const ante = Math.max(1, Math.floor(anteAmount));
  const blind = ante;
  const trips = enableTrips ? ante : 0;
  const needed = ante + blind + trips;
  if (GameState.bankroll < needed) {
    showLog("筹码不足，无法下注这一局。", "error");
    return;
  }

  GameState.deck = shuffle(createDeck());
  GameState.playerHand = [GameState.deck.pop(), GameState.deck.pop()];
  GameState.dealerHand = [GameState.deck.pop(), GameState.deck.pop()];
  GameState.board = [
    GameState.deck.pop(),
    GameState.deck.pop(),
    GameState.deck.pop(),
    GameState.deck.pop(),
    GameState.deck.pop(),
  ];
  GameState.revealedBoardCount = 0;
  GameState.bets = { ante, blind, play: 0, trips };
  GameState.bankroll -= needed;
  GameState.lastDelta = 0;
  GameState.resolved = null;
  GameState.phase = Phase.PREFLOP;
  GameState.autoTrips = enableTrips;

  syncUI();
  showPhaseLog();
}

function playerCheck() {
  if (GameState.phase === Phase.PREFLOP) {
    revealFlop();
  } else if (GameState.phase === Phase.FLOP) {
    revealRiver();
  }
}

function playerPlay(multiplier) {
  if (
    !(
      GameState.phase === Phase.PREFLOP ||
      GameState.phase === Phase.FLOP ||
      GameState.phase === Phase.RIVER
    )
  ) {
    return;
  }
  if (GameState.bets.play > 0) {
    return;
  }
  const ante = GameState.bets.ante;
  if (ante <= 0) return;

  if (GameState.phase === Phase.PREFLOP && !(multiplier === 3 || multiplier === 4)) return;
  if (GameState.phase === Phase.FLOP && multiplier !== 2) return;
  if (GameState.phase === Phase.RIVER && multiplier !== 1) return;

  const needed = ante * multiplier;
  if (GameState.bankroll < needed) {
    showLog("筹码不足，无法加注 Play。", "error");
    return;
  }

  GameState.bankroll -= needed;
  GameState.bets.play = needed;

  if (GameState.phase === Phase.PREFLOP) {
    revealFlop(true);
  } else if (GameState.phase === Phase.FLOP) {
    revealRiver(true);
  } else if (GameState.phase === Phase.RIVER) {
    goShowdown();
  }

  syncUI();
}

function playerFold() {
  if (GameState.phase !== Phase.RIVER || GameState.bets.play > 0) return;
  const ante = GameState.bets.ante;
  const blind = GameState.bets.blind;
  let delta = 0;

  delta -= ante;
  delta -= blind;

  const playerEval = evaluateHand([...GameState.playerHand, ...GameState.board]);
  const tripsKey = toKeyFromEval(playerEval);
  if (GameState.bets.trips > 0 && tripsKey) {
    const mult = PAYTABLE.trips[tripsKey];
    if (mult) {
      delta += GameState.bets.trips * mult;
    }
  }

  GameState.lastDelta = delta;
  GameState.stats.hands += 1;
  if (delta > 0) {
    GameState.stats.wins += 1;
  } else if (delta < 0) {
    GameState.stats.losses += 1;
  } else {
    GameState.stats.pushes += 1;
  }
  GameState.stats.net += delta;
  GameState.bankroll += Math.max(0, delta + GameState.bets.trips);
  GameState.phase = Phase.SETTLED;

  GameState.resolved = {
    result: delta > 0 ? "win" : delta < 0 ? "lose" : "push",
    reason: "你在 River 阶段选择弃牌。",
  };

  syncUI();
  showResultLogFold(playerEval);
}

function revealFlop(autoFromPlay = false) {
  GameState.revealedBoardCount = 3;
  GameState.phase = Phase.FLOP;
  syncUI();
  showPhaseLog(autoFromPlay);
}

function revealRiver(autoFromPlay = false) {
  GameState.revealedBoardCount = 5;
  GameState.phase = Phase.RIVER;
  syncUI();
  showPhaseLog(autoFromPlay);
}

function goShowdown() {
  GameState.revealedBoardCount = 5;
  GameState.phase = Phase.SHOWDOWN;

  const playerCards = [...GameState.playerHand, ...GameState.board];
  const dealerCards = [...GameState.dealerHand, ...GameState.board];
  const playerEval = evaluateHand(playerCards);
  const dealerEval = evaluateHand(dealerCards);
  const cmp = compareHands(playerEval, dealerEval);
  const dealerQualifies = doesDealerQualify(dealerEval);

  let delta = 0;
  let anteOutcome = "push";
  let playOutcome = "push";
  let blindOutcome = "push";
  let tripsOutcome = "push";

  if (!dealerQualifies) {
    anteOutcome = "push";
  }

  if (cmp > 0) {
    if (dealerQualifies) {
      delta += GameState.bets.ante;
      anteOutcome = "win";
    }
    delta += GameState.bets.play;
    playOutcome = "win";

    const blindKey = toKeyFromEval(playerEval);
    if (blindKey && PAYTABLE.blind[blindKey]) {
      const mult = PAYTABLE.blind[blindKey];
      delta += GameState.bets.blind * mult;
      blindOutcome = "win";
    } else {
      blindOutcome = "push";
    }
  } else if (cmp < 0) {
    if (dealerQualifies) {
      delta -= GameState.bets.ante;
      anteOutcome = "lose";
    } else {
      anteOutcome = "push";
    }
    delta -= GameState.bets.play;
    playOutcome = "lose";
    delta -= GameState.bets.blind;
    blindOutcome = "lose";
  } else {
    anteOutcome = "push";
    if (GameState.bets.play > 0) {
      playOutcome = "push";
    }
    blindOutcome = "push";
  }

  const tripsKey = toKeyFromEval(playerEval);
  if (GameState.bets.trips > 0) {
    if (tripsKey && PAYTABLE.trips[tripsKey]) {
      const mult = PAYTABLE.trips[tripsKey];
      delta += GameState.bets.trips * mult;
      tripsOutcome = "win";
    } else {
      tripsOutcome = "lose";
      delta -= GameState.bets.trips;
    }
  }

  GameState.lastDelta = delta;
  GameState.stats.hands += 1;
  if (delta > 0) {
    GameState.stats.wins += 1;
  } else if (delta < 0) {
    GameState.stats.losses += 1;
  } else {
    GameState.stats.pushes += 1;
  }
  GameState.stats.net += delta;
  GameState.bankroll += Math.max(0, delta + GameState.bets.ante + GameState.bets.blind + GameState.bets.play + GameState.bets.trips);

  GameState.phase = Phase.SETTLED;
  GameState.resolved = {
    result: delta > 0 ? "win" : delta < 0 ? "lose" : "push",
    anteOutcome,
    playOutcome,
    blindOutcome,
    tripsOutcome,
    playerEval,
    dealerEval,
    dealerQualifies,
  };

  syncUI();
  showResultLog(playerEval, dealerEval, cmp, dealerQualifies);
}

function toCardDiv(card, hiddenForDealer) {
  const div = document.createElement("div");
  if (hiddenForDealer) {
    div.className = "card back";
    return div;
  }
  const red = isRedSuit(card.suit);
  div.className = "card" + (red ? " red" : "");
  const rank = document.createElement("div");
  rank.className = "rank";
  rank.textContent = rankToLabel(card.rank);
  const suit = document.createElement("div");
  suit.className = "suit";
  suit.textContent = card.suit;
  const center = document.createElement("div");
  center.className = "center-suit";
  center.textContent = card.suit;
  div.appendChild(rank);
  div.appendChild(suit);
  div.appendChild(center);
  return div;
}

function renderHands() {
  const dealerDiv = document.getElementById("dealer-hand");
  const playerDiv = document.getElementById("player-hand");
  const boardDiv = document.getElementById("board");

  dealerDiv.innerHTML = "";
  playerDiv.innerHTML = "";
  boardDiv.innerHTML = "";

  if (GameState.phase === Phase.BETTING) {
    dealerDiv.appendChild(createPlaceholderCard());
    dealerDiv.appendChild(createPlaceholderCard());
    playerDiv.appendChild(createPlaceholderCard());
    playerDiv.appendChild(createPlaceholderCard());
    for (let i = 0; i < 5; i++) {
      boardDiv.appendChild(createPlaceholderCard());
    }
    return;
  }

  const showDealerCards = GameState.phase === Phase.SHOWDOWN || GameState.phase === Phase.SETTLED;

  if (GameState.dealerHand.length === 2) {
    dealerDiv.appendChild(toCardDiv(GameState.dealerHand[0], !showDealerCards));
    dealerDiv.appendChild(toCardDiv(GameState.dealerHand[1], !showDealerCards));
  }

  if (GameState.playerHand.length === 2) {
    playerDiv.appendChild(toCardDiv(GameState.playerHand[0], false));
    playerDiv.appendChild(toCardDiv(GameState.playerHand[1], false));
  }

  for (let i = 0; i < 5; i++) {
    if (i < GameState.revealedBoardCount) {
      boardDiv.appendChild(toCardDiv(GameState.board[i], false));
    } else {
      boardDiv.appendChild(createPlaceholderCard());
    }
  }
}

function createPlaceholderCard() {
  const div = document.createElement("div");
  div.className = "card-placeholder";
  return div;
}

function syncUI() {
  document.getElementById("bankroll-display").textContent = GameState.bankroll.toString();

  const deltaSpan = document.getElementById("delta-display");
  deltaSpan.textContent = GameState.lastDelta.toString();
  deltaSpan.classList.remove("positive", "negative");
  if (GameState.lastDelta > 0) deltaSpan.classList.add("positive");
  else if (GameState.lastDelta < 0) deltaSpan.classList.add("negative");

  document.getElementById("hands-played-display").textContent = GameState.stats.hands.toString();
  const winRate =
    GameState.stats.hands > 0 ? Math.round((GameState.stats.wins / GameState.stats.hands) * 100) : 0;
  document.getElementById("win-rate-display").textContent = `${winRate}%`;

  document.getElementById("ante-amount").textContent = GameState.bets.ante.toString();
  document.getElementById("blind-amount").textContent = GameState.bets.blind.toString();
  document.getElementById("play-amount").textContent = GameState.bets.play.toString();
  document.getElementById("trips-amount").textContent = GameState.bets.trips.toString();

  document.getElementById("stat-hands").textContent = GameState.stats.hands.toString();
  document.getElementById("stat-wins").textContent = GameState.stats.wins.toString();
  document.getElementById("stat-pushes").textContent = GameState.stats.pushes.toString();
  document.getElementById("stat-losses").textContent = GameState.stats.losses.toString();
  document.getElementById("stat-net").textContent = GameState.stats.net.toString();

  const phaseChip = document.getElementById("phase-chip");
  phaseChip.dataset.phase = GameState.phase;
  phaseChip.textContent = phaseLabel(GameState.phase);

  const dealBtn = document.getElementById("deal-button");
  const checkBtn = document.getElementById("check-button");
  const p4xBtn = document.getElementById("play-4x-button");
  const p3xBtn = document.getElementById("play-3x-button");
  const p2xBtn = document.getElementById("play-2x-button");
  const p1xBtn = document.getElementById("play-1x-button");
  const foldBtn = document.getElementById("fold-button");
  const nextBtn = document.getElementById("next-hand-button");
  const anteInput = document.getElementById("ante-input");
  const tripsToggle = document.getElementById("trips-toggle");

  dealBtn.disabled = GameState.phase !== Phase.BETTING;
  anteInput.disabled = GameState.phase !== Phase.BETTING;
  tripsToggle.disabled = GameState.phase !== Phase.BETTING;

  checkBtn.disabled = true;
  p4xBtn.disabled = true;
  p3xBtn.disabled = true;
  p2xBtn.disabled = true;
  p1xBtn.disabled = true;
  foldBtn.disabled = true;
  nextBtn.disabled = GameState.phase !== Phase.SETTLED;

  if (GameState.phase === Phase.PREFLOP) {
    checkBtn.disabled = false;
    p4xBtn.disabled = false;
    p3xBtn.disabled = false;
  } else if (GameState.phase === Phase.FLOP && GameState.bets.play === 0) {
    checkBtn.disabled = false;
    p2xBtn.disabled = false;
  } else if (GameState.phase === Phase.RIVER && GameState.bets.play === 0) {
    p1xBtn.disabled = false;
    foldBtn.disabled = false;
  }

  renderHands();
}

function phaseLabel(phase) {
  switch (phase) {
    case Phase.BETTING:
      return "等待下注";
    case Phase.PREFLOP:
      return "Pre-flop：可 Check 或 Play 3x/4x";
    case Phase.FLOP:
      return "Flop：可 Check 或 Play 2x";
    case Phase.RIVER:
      return "River：可 Play 1x 或 Fold";
    case Phase.SHOWDOWN:
      return "结算中";
    case Phase.SETTLED:
      return "本局结束";
    default:
      return "";
  }
}

function showLog(message, type) {
  const logDiv = document.getElementById("log");
  if (type === "error") {
    logDiv.innerHTML = `<span class="highlight-lose">${message}</span>`;
  } else {
    logDiv.textContent = message;
  }
}

function showPhaseLog(autoFromPlay = false) {
  if (GameState.phase === Phase.PREFLOP) {
    showLog("查看两张底牌：现在你可以选择 Check，或者直接 Play 3x/4x。", "info");
  } else if (GameState.phase === Phase.FLOP) {
    if (autoFromPlay) {
      showLog("你已经在 Pre-flop 加注 Play，本局自动进入 Flop → River。", "info");
    } else {
      showLog("翻牌 Flop 已出：你可以再 Check，看完 River 牌后再决定，或者现在 Play 2x。", "info");
    }
  } else if (GameState.phase === Phase.RIVER) {
    if (autoFromPlay) {
      showLog("你已经在 Flop 加注 Play，直接进入摊牌。", "info");
    } else {
      showLog("全部公共牌已出：你必须选择 Play 1x 继续，或者 Fold 弃牌。", "info");
    }
  }
}

function showResultLog(playerEval, dealerEval, cmp, dealerQualifies) {
  const logDiv = document.getElementById("log");
  const dealerQualText = dealerQualifies ? "庄家 Qualify（至少一对）" : "庄家未 Qualify（不足一对）";
  let outcomeText;
  if (cmp > 0) {
    outcomeText = `<span class="highlight-win">你获胜：${playerEval.name} > 庄家 ${dealerEval.name}</span>`;
  } else if (cmp < 0) {
    outcomeText = `<span class="highlight-lose">你落败：${playerEval.name} < 庄家 ${dealerEval.name}</span>`;
  } else {
    outcomeText = `平局：双方都是 ${playerEval.name}`;
  }
  const delta = GameState.lastDelta;
  const deltaText =
    delta > 0
      ? `<span class="highlight-win">本局净赢 +${delta}</span>`
      : delta < 0
      ? `<span class="highlight-lose">本局净输 ${delta}</span>`
      : "本局收支为 0";

  logDiv.innerHTML = `${dealerQualText}。${outcomeText}。${deltaText}。`;
}

function showResultLogFold(playerEval) {
  const logDiv = document.getElementById("log");
  const tripsKey = toKeyFromEval(playerEval);
  const tripsText =
    GameState.bets.trips > 0 && tripsKey && PAYTABLE.trips[tripsKey]
      ? "你的 Trips 奖金注因为达到三条+而获赔。"
      : "本局没有拿到三条+，Trips 注失败。";
  const delta = GameState.lastDelta;
  const deltaText =
    delta > 0
      ? `<span class="highlight-win">本局净赢 +${delta}</span>`
      : delta < 0
      ? `<span class="highlight-lose">本局净输 ${delta}</span>`
      : "本局收支为 0";

  logDiv.innerHTML = `你在 River 阶段选择弃牌，放弃对庄家的主游戏比牌。${tripsText}${deltaText}`;
}

function resetForNextHand() {
  GameState.phase = Phase.BETTING;
  GameState.bets = { ante: 0, blind: 0, play: 0, trips: 0 };
  GameState.playerHand = [];
  GameState.dealerHand = [];
  GameState.board = [];
  GameState.revealedBoardCount = 0;
  GameState.resolved = null;
  GameState.lastDelta = 0;
  syncUI();
  showLog("请设置 Ante 金额并点击“发牌开局”。", "info");
}

function attachEvents() {
  document.getElementById("deal-button").addEventListener("click", () => {
    const anteInput = document.getElementById("ante-input");
    const tripsToggle = document.getElementById("trips-toggle");
    const ante = Number(anteInput.value) || 0;
    startHand(ante, tripsToggle.checked);
  });

  document.getElementById("check-button").addEventListener("click", () => {
    playerCheck();
  });

  document.getElementById("play-4x-button").addEventListener("click", () => {
    playerPlay(4);
  });
  document.getElementById("play-3x-button").addEventListener("click", () => {
    playerPlay(3);
  });
  document.getElementById("play-2x-button").addEventListener("click", () => {
    playerPlay(2);
  });
  document.getElementById("play-1x-button").addEventListener("click", () => {
    playerPlay(1);
  });

  document.getElementById("fold-button").addEventListener("click", () => {
    playerFold();
  });

  document.getElementById("next-hand-button").addEventListener("click", () => {
    resetForNextHand();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  syncUI();
  attachEvents();
  showLog("请设置 Ante 金额并点击“发牌开局”。", "info");
});

