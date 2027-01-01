
/* =====================================
   MAFIA NEX - MAIN GAME SCRIPT
===================================== */

const $ = (id) => document.getElementById(id);

const socket = io();

const STORAGE_KEY = "mafia_nex_player";

let player = {
  name: "",
  avatar: "🕵️",
  gems: 10,
  coins: 703,
  wins: 0,
  losses: 0,
  friends: []
};

let currentRoom = null;
let gamePhase = 0;

const phases = ["🌙 شب", "☀️ روز", "🗳️ رأی‌گیری"];

function savePlayer() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(player));
}

function loadPlayer() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") {
      player = { ...player, ...saved };
      if (!Array.isArray(player.friends)) player.friends = [];
    }
  } catch (error) {
    console.warn("Player data could not be loaded.");
  }
}

function toast(message) {
  const box = $("toast");
  if (!box) return;

  box.textContent = message;
  box.classList.add("show");

  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    box.classList.remove("show");
  }, 2600);
}

function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.add("hidden");
  });

  const target = $(screenId);

  if (target) {
    target.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

function updateUI() {
  $("playerName").textContent = player.name;
  $("profileName").textContent = player.name;

  $("lobbyAvatar").textContent = player.avatar;
  $("profileAvatar").textContent = player.avatar;

  $("gemCount").textContent = player.gems;
  $("coinCount").textContent = player.coins;

  $("winCount").textContent = player.wins;
  $("starCount").textContent = calculateStars(player.wins);

  $("profileLevel").textContent = getLevel();
  $("playerLevel").textContent = getLevel();

  $("statsWins").textContent = player.wins;
  $("statsLosses").textContent = player.losses;
  $("statsLevel").textContent = getLevel();

  renderFriends();
}

function getLevel() {
  return Math.floor((player.wins + player.losses) / 5) + 1;
}

function calculateStars(wins) {
  if (wins >= 50) return 5;
  if (wins >= 25) return 4;
  if (wins >= 15) return 3;
  if (wins >= 10) return 2;
  if (wins >= 5) return 1;
  return 0;
}

/* =====================================
   LOGIN
===================================== */

$("loginBtn").addEventListener("click", () => {
  const name = $("username").value.trim();

  if (name.length < 2) {
    toast("نام بازیکن باید حداقل دو حرف باشد.");
    return;
  }

  player.name = name.slice(0, 20);
  savePlayer();

  showScreen("avatarScreen");
});

/* =====================================
   AVATAR
===================================== */

document.querySelectorAll(".avatar").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".avatar").forEach(item => {
      item.classList.remove("selected");
    });

    button.classList.add("selected");
    player.avatar = button.dataset.avatar;
  });
});

$("confirmAvatar").addEventListener("click", () => {
  savePlayer();
  updateUI();
  showScreen("lobbyScreen");
  toast("به MAFIA NEX خوش آمدی!");
});

/* =====================================
   NAVIGATION
===================================== */

document.querySelectorAll("[data-screen]").forEach(button => {
  button.addEventListener("click", () => {
    const target = button.dataset.screen;

    if (target === "lobbyScreen" && currentRoom) {
      socket.disconnect();
      currentRoom = null;

      setTimeout(() => socket.connect(), 200);
    }

    showScreen(target);
    updateUI();
  });
});

/* =====================================
   SOCKET CONNECTION
===================================== */

socket.on("connect", () => {
  console.log("MAFIA NEX connected:", socket.id);
});

socket.on("disconnect", () => {
  console.log("Connection disconnected");
});

socket.on("connect_error", () => {
  toast("اتصال به سرور برقرار نشد.");
});

/* =====================================
   CREATE ROOM
===================================== */

$("createRoomBtn").addEventListener("click", () => {
  if (!socket.connected) {
    toast("ابتدا اتصال به سرور را بررسی کن.");
    return;
  }

  socket.emit("createRoom", {
    name: player.name
  }, (response) => {
    if (!response || !response.success) {
      toast("ساخت اتاق انجام نشد.");
      return;
    }

    currentRoom = response.code;

    $("roomCode").textContent = response.code;
    $("activeRoomCode").textContent = response.code;

    $("createdRoom").classList.remove("hidden");

    renderPlayers([
      { name: player.name, id: socket.id }
    ]);

    $("roomMessages").innerHTML = "";
    showScreen("roomScreen");

    toast("اتاق ساخته شد!");
  });
});

/* =====================================
   JOIN ROOM
===================================== */

$("joinRoomBtn").addEventListener("click", () => {
  const code = $("roomInput").value.trim();

  if (!/^\d{6}$/.test(code)) {
    toast("کد اتاق باید شش رقم باشد.");
    return;
  }

  if (!socket.connected) {
    toast("به سرور متصل نیستی.");
    return;
  }

  socket.emit("joinRoom", {
    code,
    name: player.name
  }, (response) => {
    if (!response || !response.success) {
      toast(response?.message || "ورود به اتاق ناموفق بود.");
      return;
    }

    currentRoom = response.code;

    $("activeRoomCode").textContent = response.code;
    $("roomCode").textContent = response.code;
    $("roomMessages").innerHTML = "";

    renderPlayers(response.players || []);
    showScreen("roomScreen");

    toast("با موفقیت وارد اتاق شدی!");
  });
});

/* =====================================
   ROOM PLAYERS
===================================== */

function renderPlayers(players) {
  const list = $("playerList");
  list.innerHTML = "";

  players.forEach((person, index) => {
    const item = document.createElement("div");

    item.textContent =
      `${index + 1}. ${person.name || "بازیکن"}`;

    list.appendChild(item);
  });
}

socket.on("roomUpdate", (players) => {
  renderPlayers(players);
});

/* =====================================
   ROOM CHAT
===================================== */

function addMessage(container, name, message) {
  const item = document.createElement("div");
  const strong = document.createElement("strong");
  const text = document.createElement("span");

  strong.textContent = name + ": ";
  text.textContent = message;

  item.appendChild(strong);
  item.appendChild(text);

  container.appendChild(item);
  container.scrollTop = container.scrollHeight;
}

function sendRoomMessage() {
  const input = $("roomMessageInput");
  const message = input.value.trim();

  if (!message) return;

  if (!currentRoom) {
    toast("ابتدا وارد یک اتاق شو.");
    return;
  }

  if (!socket.connected) {
    toast("اتصال سرور قطع شده است.");
    return;
  }

  socket.emit("chatMessage", message);
  input.value = "";
}

$("sendRoomMessage").addEventListener("click", sendRoomMessage);

$("roomMessageInput").addEventListener("keydown", event => {
  if (event.key === "Enter") sendRoomMessage();
});

socket.on("newMessage", data => {
  addMessage(
    $("roomMessages"),
    data.name || "بازیکن",
    data.message || ""
  );
});

/* =====================================
   GAME DEMO
===================================== */

$("startGameBtn").addEventListener("click", () => {
  if (!currentRoom) {
    toast("ابتدا وارد اتاق شو.");
    return;
  }

  $("gameArea").classList.remove("hidden");

  gamePhase = 0;
  $("gamePhase").textContent = phases[gamePhase];

  $("gameMessage").textContent =
    "مرحله آزمایشی بازی فعال شد.";

  $("roleBox").textContent =
    "سیستم نقش‌ها و شروع مسابقه چندنفره هنوز باید به سرور اضافه شود.";

  toast("بخش آزمایشی بازی باز شد.");
});

$("nextPhaseBtn").addEventListener("click", () => {
  gamePhase = (gamePhase + 1) % phases.length;

  $("gamePhase").textContent = phases[gamePhase];

  $("gameMessage").textContent =
    "این تغییر فعلاً فقط نمایشی و روی همین دستگاه است.";
});

/* =====================================
   RANKED GAME
===================================== */

$("rankedBtn").addEventListener("click", () => {
  $("rankedStatus").textContent =
    "سیستم مسابقات امتیازی و پیدا کردن حریف هنوز به سرور متصل نشده است.";

  toast("مسابقات امتیازی در مرحله توسعه است.");
});

/* =====================================
   TEST SHOP
===================================== */

document.querySelectorAll("[data-buy-gems]").forEach(button => {
  button.addEventListener("click", () => {
    const amount = Number(button.dataset.buyGems);

    if (![50, 100, 500, 1000].includes(amount)) return;

    const confirmed = confirm(
      `${amount} جم آزمایشی به حساب اضافه شود؟`
    );

    if (!confirmed) return;

    player.gems += amount;

    savePlayer();
    updateUI();

    toast(`${amount} جم آزمایشی اضافه شد!`);
  });
});

/* =====================================
   FRIENDS
===================================== */

$("addFriendBtn").addEventListener("click", () => {
  const input = $("friendName");
  const name = input.value.trim();

  if (name.length < 2) {
    toast("نام دوست را وارد کن.");
    return;
  }

  if (name === player.name) {
    toast("نمی‌توانی خودت را اضافه کنی.");
    return;
  }

  if (player.friends.includes(name)) {
    toast("این بازیکن قبلاً اضافه شده است.");
    return;
  }

  player.friends.push(name);
  savePlayer();

  input.value = "";
  renderFriends();

  toast("دوست به فهرست اضافه شد.");
});

function renderFriends() {
  const list = $("friendsList");
  if (!list) return;

  list.innerHTML = "";

  if (!player.friends.length) {
    list.textContent = "هنوز دوستی اضافه نکرده‌ای.";
    return;
  }

  player.friends.forEach(name => {
    const item = document.createElement("div");
    item.textContent = "👤 " + name;
    list.appendChild(item);
  });
}

/* =====================================
   LOCAL CHAT
===================================== */

$("sendPublicMessage").addEventListener("click", sendLocalMessage);

$("publicMessageInput").addEventListener("keydown", event => {
  if (event.key === "Enter") sendLocalMessage();
});

function sendLocalMessage() {
  const input = $("publicMessageInput");
  const message = input.value.trim();

  if (!message) return;

  addMessage($("publicMessages"), player.name, message);

  input.value = "";

  toast("پیام فقط در همین دستگاه نمایش داده شد.");
}

/* =====================================
   MISSIONS
===================================== */

function renderMissions() {
  const list = $("missionsList");

  list.innerHTML = "";

  const missions = [
    "🎮 شرکت در اولین مسابقه",
    "🏆 کسب پنج برد واقعی",
    "⭐ رسیدن به ستاره اول"
  ];

  missions.forEach(mission => {
    const item = document.createElement("div");
    item.textContent = mission;
    list.appendChild(item);
  });
}

/* =====================================
   LEADERBOARD
===================================== */

function renderLeaderboard() {
  const list = $("leaderboardList");

  list.innerHTML = "";

  const item = document.createElement("div");
  item.textContent =
    "جدول رتبه‌بندی پس از راه‌اندازی سیستم مسابقات نمایش داده می‌شود.";

  list.appendChild(item);
}

/* =====================================
   STARTUP
===================================== */

loadPlayer();
updateUI();
renderMissions();
renderLeaderboard();

if (player.name) {
  $("username").value = player.name;
  showScreen("lobbyScreen");
} else {
  showScreen("loginScreen");
}

console.log("MAFIA NEX loaded successfully.");

