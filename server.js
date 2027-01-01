/* رتبه‌بندی */

function renderLeaderboard() {
  const list = $("leaderboardList");
  if (!list) return;

  list.textContent = "هنوز اطلاعات برد بازیکنان ثبت نشده است.";
}

/* مأموریت‌ها */

function renderMissions() {
  const list = $("missionsList");
  if (!list) return;

  list.innerHTML = "";

  const missions = [
    "🎯 اولین پیروزی: یک برد واقعی",
    "⭐ مبارز حرفه‌ای: ۵ برد واقعی",
    "👑 افسانه مافیا: ۱۰ برد واقعی"
  ];

  missions.forEach(mission => {
    const item = document.createElement("div");
    item.className = "player-item";
    item.textContent = mission;
    list.appendChild(item);
  });
}

/* اتصال دکمه‌ها */

function connectButtons() {
  $("confirmAvatar")?.addEventListener("click", confirmAvatar);
  $("createRoomBtn")?.addEventListener("click", createRoom);
  $("joinRoomBtn")?.addEventListener("click", joinRoom);
  $("startGameBtn")?.addEventListener("click", startGame);

  $("sendRoomMessage")?.addEventListener("click", sendRoomMessage);
  $("sendPublicMessage")?.addEventListener("click", sendPublicMessage);

  $("addFriendBtn")?.addEventListener("click", addFriend);
  $("nextPhaseBtn")?.addEventListener("click", nextPhase);

  document.querySelectorAll(".shop-item").forEach(button => {
    button.addEventListener("click", () => {
      buyGems(Number(button.dataset.gems));
    });
  });

  document.querySelectorAll("[data-screen]").forEach(button => {
    button.addEventListener("click", () => {
      const screen = button.dataset.screen;
      if (screen) showScreen(screen);
    });
  });
}

/* دریافت رویدادهای سرور */

if (socket) {
  socket.on("connect", () => {
    notify("اتصال به سرور برقرار شد.");
  });

  socket.on("disconnect", () => {
    notify("اتصال قطع شد؛ در حال اتصال مجدد...");
  });

  socket.on("connect_error", error => {
    console.error("Socket error:", error.message);
  });

  socket.on("roomCreated", data => {
    renderRoom(data);
    notify("اتاق ساخته شد.");
  });

  socket.on("roomJoined", data => {
    renderRoom(data);
    notify("وارد اتاق شدی.");
  });

  socket.on("roomUpdate", renderRoom);

  socket.on("newMessage", addChatMessage);

  socket.on("systemMessage", addSystemMessage);

  socket.on("gameError", message => {
    notify(typeof message === "string" ? message : "خطا در بازی");
  });

  socket.on("gameStarted", data => {
    notify(data?.message || "بازی شروع شد.");
  });
}

/* اجرای اولیه */

document.addEventListener("DOMContentLoaded", () => {
  connectButtons();
  updateProfile();
  renderFriends();
  renderMissions();
  renderLeaderboard();

  if ($("username") && state.username) {
    $("username").value = state.username;
  }

  if (state.username && state.avatar) {
    showScreen("lobbyScreen");
  } else {
    showScreen("loginScreen");
  }

  console.log("MAFIA NEX loaded.");
});
