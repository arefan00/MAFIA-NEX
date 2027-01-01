
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (req, res) => {
  res.json({
    status: "online",
    game: "MAFIA NEX"
  });
});

const rooms = new Map();

io.on("connection", (socket) => {
  socket.on("createRoom", (data, callback) => {
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    rooms.set(code, {
      players: [{ id: socket.id, name: data?.name || "بازیکن" }],
      messages: []
    });

    socket.join(code);
    socket.data.roomCode = code;

    if (typeof callback === "function") {
      callback({ success: true, code });
    }
  });

  socket.on("joinRoom", (data, callback) => {
    const code = String(data?.code || "").trim();
    const room = rooms.get(code);

    if (!room) {
      if (typeof callback === "function") {
        callback({ success: false, message: "اتاق پیدا نشد." });
      }
      return;
    }

    if (room.players.length >= 12) {
      if (typeof callback === "function") {
        callback({ success: false, message: "ظرفیت اتاق تکمیل است." });
      }
      return;
    }

    room.players.push({
      id: socket.id,
      name: data?.name || "بازیکن"
    });

    socket.join(code);
    socket.data.roomCode = code;

    io.to(code).emit("roomUpdate", room.players);

    if (typeof callback === "function") {
      callback({ success: true, code, players: room.players });
    }
  });

  socket.on("chatMessage", (message) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);

    if (!room || typeof message !== "string") return;

    const cleanMessage = message.trim().slice(0, 300);
    if (!cleanMessage) return;

    const player = room.players.find(p => p.id === socket.id);
    const item = {
      name: player?.name || "بازیکن",
      message: cleanMessage
    };

    io.to(code).emit("newMessage", item);
  });

  socket.on("disconnect", () => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);

    if (!room) return;

    room.players = room.players.filter(p => p.id !== socket.id);

    if (room.players.length === 0) {
      rooms.delete(code);
    } else {
      io.to(code).emit("roomUpdate", room.players);
    }
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`MAFIA NEX running on port ${PORT}`);
});

