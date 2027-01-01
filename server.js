
/* ==========================================
   MAFIA NEX - ONLINE CLIENT
   Compatible with server.js
   ========================================== */

"use strict";

/* اتصال به سرور */
const socket = typeof io === "function"
  ? io({ reconnection: true, reconnectionAttempts: Infinity })
  : null;

/* اطلاعات بازیکن */
const state = {
  username: localStorage.getItem("mafiaNexUsername") || "",
  avatar: localStorage.getItem("mafiaNexAvatar") || "🕵️",
  selectedAvatar: "🕵️",
  roomCode: "",
  players: [],
  gems: 0,
  coins: 0,
  wins: 0
};

const avatars = ["🕵️", "🥷", "🎩", "👑", "🦹", "😎", "🕶️", "🧛", "🦊"];

/* ابزارهای عمومی */
function $(id) {
  return document.getElementById(id);
}

function firstElement(ids) {
  for (const id of ids) {
    const element = $(id);
    if (element) return element;
  }
  return null;
}

function notify(message) {
  let box = $("gameNotice");

  if (!box) {
    box = document.createElement("div");
    box.id = "gameNotice";
    box.className = "notice";
    document.body.appendChild(box);
  }

  box.textContent = message;
  box.style.display = "block";

  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => {
    box.style.display = "none";
  }, 3500);
}

function setText(ids, value) {
  const element = firstElement(ids);
  if (element) element.textContent = value;
}

/* مدیریت صفحات */
function showScreen(id) {
  const screens = document.querySelectorAll(".screen");

  screens.forEach(screen => {
    screen.classList.add("hidden");
    screen.style.display = "none";
  });

  const target = $(id);

  if (!target) {
    notify("صفحه موردنظر در HTML پیدا نشد: " + id);
    return;
  }

  target.classList.remove("hidden");
  target.style.display = "block";

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openGameSection(id) {
  showScreen(id);
}

/* ورود */
function login() {
  const input = $("username");
  const name = input ? input.value.trim() : "";

  if (name.length < 2 || name.length > 20) {
    notify("نام بازیکن باید بین ۲ تا ۲۰ حرف باشد.");
    return;
  }

  state.username = name;
  localStorage.setItem("mafiaNexUsername", name);

  setText(["playerName", "profileName"], name);

  showScreen("avatarScreen");
  renderAvatars();
}

/* انتخاب آواتار */
function renderAvatars() {
  const container = firstElement(["avatarGrid", "avatars"]);

  if (!container) return;

  container.innerHTML = "";

  avatars.forEach(avatar => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "avatar-option";
    button.textContent = avatar;

    if (avatar === state.selectedAvatar) {
      button.classList.add("selected");
    }

    button.addEventListener("click", () => {
      state.selectedAvatar = avatar;
      renderAvatars();
    });

    container.appendChild(button);
  });
}

function confirmAvatar() {
  state.avatar = state.selectedAvatar;
  localStorage.setItem("mafiaNexAvatar", state.avatar);

  updateProfile();
  showScreen("lobbyScreen");
}

/* پروفایل */
function updateProfile() {
  setText(["playerName", "profileName"], state.username);
  setText(["profileAvatar", "playerAvatar"], state.avatar);
  setText(["gemCount"], state.gems);
  setText(["coinCount"], state.coins);
  setText(["winCount"], state.wins);
}

/* بررسی اتصال */
function checkConnection() {
  if (!socket || !socket.connected) {
    notify("سرور متصل نیست. آدرس سایت و وضعیت سرور را بررسی کن.");
    return false;
  }
  return true;
}

/* ساخت اتاق */
function createRoom() {
  if (!state.username) {
    notify("ابتدا وارد بازی شو.");
    showScreen("loginScreen");
    return;
  }

  if (!checkConnection()) return;

  socket.emit("createRoom", {
    username: state.username,
    avatar: state.avatar
  });
}

/* ورود به اتاق */
function joinRoom() {
  const input = firstElement(["roomCodeInput", "roomCodeEntry"]);
  const code = input ? input.value.trim().toUpperCase() : "";

  if (!code) {
    notify("کد اتاق را وارد کن.");
    return;
  }

  if (!checkConnection()) return;

  socket.emit("joinRoom", {
    code,
    username: state.username,
    avatar: state.avatar
  });
}

/* نمایش اطلاعات اتاق */
function renderRoom(data) {
  if (!data) return;

  state.roomCode = data.code || state.roomCode;
  state.players = data.players || [];

  setText(["roomCode", "roomCodeDisplay"], state.roomCode);

  const list = firstElement(["roomPlayers", "playersList"]);

  if (list) {
    list.innerHTML = "";

    state.players.forEach(player => {
      const item = document.createElement("div");
      item.className = "player-item";

      const avatar = document.createElement("span");
      avatar.textContent = (player.avatar || "🕵️") + " ";

      const name = document.createElement("strong");
      name.textContent = player.username || "بازیکن";

      item.append(avatar, name);
      list.appendChild(item);
    });
  }

  showScreen("roomScreen");
}

/* خروج از اتاق */
function leaveRoom() {
  if (socket && socket.connected && state.roomCode) {
    socket.emit("leaveRoom");
  }

  state.roomCode = "";
  state.players = [];
  showScreen("lobbyScreen");
}

/* شروع بازی آزمایشی */
function startGame() {
  if (!checkConnection()) return;

  if (!state.roomCode) {
    notify("ابتدا وارد یک اتاق شو.");
    return;
  }

  socket.emit("startGame");
}

/* چت */
function sendMessage() {
  const input = firstElement(["chatInput", "messageInput"]);
  const message = input ? input.value.trim() : "";

  if (!message) return;

  if (!state.roomCode) {
    notify("ابتدا وارد اتاق شو.");
    return;
  }

  if (!checkConnection()) return;

  socket.emit("roomMessage", { message });

  input.value = "";
}

function addChatMessage(data) {
  const box = firstElement(["chatMessages", "chatBox"]);

  if (!box) return;

  const item = document.createElement("div");
  item.className = "chat-message";

  const name = document.createElement("strong");
  name.textContent = (data.username || "بازیکن") + ": ";

  const message = document.createElement("span");
  message.textContent = data.message || "";

  item.append(name, message);
  box.appendChild(item);
  box.scrollTop = box.scrollHeight;
}

function addSystemMessage(data) {
  const box = firstElement(["chatMessages", "chatBox"]);
  if (!box) return;

  const item = document.createElement("div");
  item.className = "notice";
  item.textContent = data.message || "پیام سیستم";

  box.appendChild(item);
  box.scrollTop = box.scrollHeight;
}

/* فروشگاه - فقط نمایشی */
function buyGems(amount) {
  const prices = {
    50: 25000,
    100: 70000,
    500: 250000,
    1000: 450000
  };

  if (!prices[amount]) {
    notify("بسته جم معتبر نیست.");
    return;
  }

  notify(
    "خرید آزمایشی " + amount +
    " جم؛ درگاه پرداخت هنوز فعال نشده است."
  );
}

/* دوستان - فهرست محلی */
function addFriend() {
  const input = $("friendInput");
  const name = input ? input.value.trim() : "";
  const list = $("friendsList");

  if (name.length < 2) {
    notify("نام دوست را وارد کن.");
    return;
  }

  if (!list) {
    notify("بخش دوستان در HTML پیدا نشد.");
    return;
  }

  const item = document.createElement("div");
  item.className = "player-item";
  item.textContent = "👤 " + name;

  list.appendChild(item);
  input.value = "";

  notify("به فهرست محلی دوستان اضافه شد.");
}

/* دریافت رویدادهای سرور */
if (socket) {
  socket.on("connect", () => {
    console.log("MAFIA NEX connected:", socket.id);
    notify("اتصال به سرور برقرار شد.");
  });

  socket.on("disconnect", () => {
    notify("اتصال سرور قطع شد؛ تلاش برای اتصال مجدد...");
  });

  socket.on("connect_error", error => {
    console.error("Connection error:", error.message);
  });

  socket.on("serverStatus", data => {
    console.log("Server:", data.message);
  });

  socket.on("roomCreated", data => {
    state.roomCode = data.code;
    state.players = data.players || [];
    renderRoom(data);
    notify("اتاق با موفقیت ساخته شد.");
  });

  socket.on("roomJoined", data => {
    state.roomCode = data.code;
    state.players = data.players || [];
    renderRoom(data);
    notify("با موفقیت وارد اتاق شدی.");
  });

  socket.on("roomUpdate", data => {
    renderRoom(data);
  });

  socket.on("newMessage", data => {
    addChatMessage(data);
  });

  socket.on("systemMessage", data => {
    addSystemMessage(data);
  });

  socket.on("gameError", message => {
    notify(message);
  });

  socket.on("gameStarted", data => {
    notify(data.message || "بازی شروع شد.");
    console.log("Game started:", data);
  });
}

/* دکمه های دارای data-screen */
document.addEventListener("click", event => {
  const button = event.target.closest("[data-screen]");

  if (button) {
    const screen = button.getAttribute("data-screen");
    if (screen) showScreen(screen);
  }

  const back = event.target.closest("[data-back-home]");

  if (back) {
    showScreen("lobbyScreen");
  }
});

/* اجرای اولیه */
document.addEventListener("DOMContentLoaded", () => {
  updateProfile();

  if ($("avatarGrid") || $("avatars")) {
    renderAvatars();
  }

  if (state.username) {
    const input = $("username");
    if (input) input.value = state.username;
  }

  console.log("MAFIA NEX client loaded.");
});


