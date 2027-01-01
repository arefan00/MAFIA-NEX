
const socket = io();
let isAdmin = false;

function showSection(id) {
  document.querySelectorAll("main > section").forEach(section => {
    section.hidden = section.id !== id;
  });
}

function createRoom() {
  const input = document.getElementById("roomName");
  const name = input.value.trim();

  if (!name) {
    alert("لطفاً نام اتاق را وارد کن");
    return;
  }

  socket.emit("create-room", { name });
  input.value = "";
}

socket.on("room-request-sent", id => {
  document.getElementById("requestMessage").textContent =
    "درخواست نام اتاق ارسال شد. کد درخواست: " + id;
});

socket.on("room-list", rooms => {
  const list = document.getElementById("roomList");
  list.innerHTML = "";

  rooms.forEach(room => {
    const item = document.createElement("div");
    item.className = "room";

    const title = document.createElement("strong");
    title.textContent = room.name;

    const count = document.createElement("p");
    count.textContent = room.players + " از " + room.maxPlayers + " بازیکن";

    const button = document.createElement("button");
    button.textContent = "ورود به اتاق";
    button.onclick = () => socket.emit("join-room", room.id);

    item.append(title, count, button);
    list.appendChild(item);
  });
});

socket.on("joined-room", room => {
  alert("وارد اتاق " + room.name + " شدی!");
});

function adminLogin() {
  const password = document.getElementById("adminPassword").value;
  socket.emit("admin-login", password);
}

socket.on("admin-status", success => {
  isAdmin = success;
  alert(success ? "ورود مدیر موفق بود" : "رمز اشتباه است");
});

socket.on("admin-room-request", room => {
  if (!isAdmin) return;

  const item = document.createElement("div");
  item.className = "room";

  const title = document.createElement("p");
  title.textContent = "درخواست نام اتاق: " + room.name;

  const approve = document.createElement("button");
  approve.textContent = "تأیید نام";
  approve.onclick = () => {
    socket.emit("approve-room", room.id);
    item.remove();
  };

  const reject = document.createElement("button");
  reject.textContent = "رد درخواست";
  reject.onclick = () => {
    socket.emit("reject-room", room.id);
    item.remove();
  };

  item.append(title, approve, reject);
  document.getElementById("requests").appendChild(item);
});

showSection("home");
