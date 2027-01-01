
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const rooms = new Map();
const admins = new Set();

io.on("connection", socket => {
  socket.on("admin-login", password => {
    if (password === process.env.ADMIN_PASSWORD) {
      admins.add(socket.id);
      socket.emit("admin-status", true);
    }
  });

  socket.on("create-room", data => {
    const name = String(data.name || "").trim().slice(0, 25);
    if (!name) return;

    const id = Math.random().toString(36).slice(2, 8).toUpperCase();

    rooms.set(id, {
      id,
      name,
      owner: socket.id,
      approved: false,
      players: [socket.id],
      maxPlayers: 10
    });

    socket.emit("room-request-sent", id);
    io.emit("room-list", publicRooms());
    io.emit("admin-room-request", { id, name });
  });

  socket.on("approve-room", id => {
    if (!admins.has(socket.id)) return;
    const room = rooms.get(id);
    if (!room) return;

    room.approved = true;
    io.emit("room-list", publicRooms());
  });

  socket.on("reject-room", id => {
    if (!admins.has(socket.id)) return;
    rooms.delete(id);
    io.emit("room-list", publicRooms());
  });

  socket.on("join-room", id => {
    const room = rooms.get(id);
    if (!room || !room.approved) return;
    if (room.players.length >= room.maxPlayers) return;

    if (!room.players.includes(socket.id)) {
      room.players.push(socket.id);
    }

    socket.join(id);
    socket.emit("joined-room", {
      id,
      name: room.name,
      players: room.players.length
    });

    io.emit("room-list", publicRooms());
  });

  socket.on("disconnect", () => {
    admins.delete(socket.id);

    for (const [id, room] of rooms) {
      room.players = room.players.filter(p => p !== socket.id);
      if (!room.players.length) rooms.delete(id);
    }

    io.emit("room-list", publicRooms());
  });
});

function publicRooms() {
  return [...rooms.values()]
    .filter(r => r.approved)
    .map(r => ({
      id: r.id,
      name: r.name,
      players: r.players.length,
      maxPlayers: r.maxPlayers
    }));
}

app.get("/health", (req, res) => {
  res.json({ status: "online", game: "MAFIA NEX" });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log("MAFIA NEX running on port " + PORT);
});
