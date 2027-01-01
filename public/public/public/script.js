
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;

const rooms = new Map();
const socketRooms = new Map();

function makeCode() {
  let code;

  do {
    code = crypto.randomBytes(3).toString("hex").toUpperCase();
  } while (rooms.has(code));

  return code;
}

function cleanText(value, max = 30) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function getRoomPlayers(room) {
  return room.players.map(player => ({
    username: player.username,
    avatar: player.avatar
  }));
}

function sendRoomUpdate(code) {
  const room = rooms.get(code);
  if (!room) return;

  io.to(code).emit("roomUpdate", {
    code,
    players: getRoomPlayers(room),
    host: room.host,
    status: room.status
  });
}

function removePlayer(socket) {
  const code = socketRooms.get(socket.id);
  if (!code) return;

  const room = rooms.get(code);

  socketRooms.delete(socket.id);

  if (!room) return;

  room.players = room.players.filter(
    player => player.id !== socket.id
  );

  socket.leave(code);

  if (room.players.length === 0) {
    rooms.delete(code);
    return;
  }

  if (room.host === socket.id) {
    room.host = room.players[0].id;
  }

  sendRoomUpdate(code);
}

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/health", (req, res) => {
  res.json({
    status: "online",
    game: "MAFIA NEX",
    rooms: rooms.size,
    players: io.engine.clientsCount
  });
});

io.on("connection", socket => {
  console.log("Player connected:", socket.id);

  socket.emit("serverStatus", {
    online: true,
    message: "به سرور MAFIA NEX متصل شدی."
  });

  // ساخت اتاق
  socket.on("createRoom", data => {
    const username = cleanText(data?.username, 20);
    const avatar = cleanText(data?.avatar, 10) || "🕵️";

    if (username.length < 2) {
      socket.emit("gameError", "نام بازیکن معتبر نیست.");
      return;
    }

    removePlayer(socket);

    const code = makeCode();

    const room = {
      code,
      host: socket.id,
      status: "waiting",
      players: [{
        id: socket.id,
        username,
        avatar
      }],
      messages: [],
      createdAt: Date.now()
    };

    rooms.set(code, room);
    socketRooms.set(socket.id, code);

    socket.join(code);

    socket.emit("roomCreated", {
      code,
      players: getRoomPlayers(room)
    });

    sendRoomUpdate(code);
  });

  // ورود به اتاق
  socket.on("joinRoom", data => {
    const code = cleanText(data?.code, 10).toUpperCase();
    const username = cleanText(data?.username, 20);
    const avatar = cleanText(data?.avatar, 10) || "🕵️";

    const room = rooms.get(code);

    if (!room) {
      socket.emit("gameError", "اتاق پیدا نشد.");
      return;
    }

    if (username.length < 2) {
      socket.emit("gameError", "نام بازیکن معتبر نیست.");
      return;
    }

    if (room.status !== "waiting") {
      socket.emit("gameError", "بازی این اتاق شروع شده است.");
      return;
    }

    if (room.players.length >= 12) {
      socket.emit("gameError", "ظرفیت اتاق تکمیل است.");
      return;
    }

    removePlayer(socket);

    room.players.push({
      id: socket.id,
      username,
      avatar
    });

    socketRooms.set(socket.id, code);
    socket.join(code);

    socket.emit("roomJoined", {
      code,
      players: getRoomPlayers(room)
    });

    io.to(code).emit("systemMessage", {
      message: username + " وارد اتاق شد."
    });

    sendRoomUpdate(code);
  });

  // ارسال پیام در چت اتاق
  socket.on("roomMessage", data => {
    const code = socketRooms.get(socket.id);
    const room = rooms.get(code);

    if (!room) return;

    const player = room.players.find(
      item => item.id === socket.id
    );

    if (!player) return;

    const message = cleanText(data?.message, 300);

    if (!message) return;

    const chatMessage = {
      username: player.username,
      avatar: player.avatar,
      message,
      time: Date.now()
    };

    room.messages.push(chatMessage);

    if (room.messages.length > 100) {
      room.messages.shift();
    }

    io.to(code).emit("newMessage", chatMessage);
  });

  // شروع بازی آزمایشی
  socket.on("startGame", () => {
    const code = socketRooms.get(socket.id);
    const room = rooms.get(code);

    if (!room) return;

    if (room.host !== socket.id) {
      socket.emit("gameError", "فقط سازنده اتاق می‌تواند بازی را شروع کند.");
      return;
    }

    if (room.players.length < 4) {
      socket.emit("gameError", "برای شروع آزمایشی حداقل ۴ بازیکن لازم است.");
      return;
    }

    room.status = "playing";

    io.to(code).emit("gameStarted", {
      message: "بازی شروع شد!",
      players: getRoomPlayers(room)
    });

    sendRoomUpdate(code);
  });

  // خروج از اتاق
  socket.on("leaveRoom", () => {
    removePlayer(socket);
  });

  // قطع اتصال
  socket.on("disconnect", () => {
    removePlayer(socket);
    console.log("Player disconnected:", socket.id);
  });
});

// مدیریت خطا
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({
    error: "خطای داخلی سرور"
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("MAFIA NEX server running on port " + PORT);
});
