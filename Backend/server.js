import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import sequelize from "./db.js";
import Board from "./models/Board.js";
import Column from "./models/Column.js";
import Card from "./models/Card.js";


const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json());

// test route
app.get("/", (req, res) => {
  res.send("Server is running!");
});

// socket test
io.on("connection", (socket) => {
  console.log("User connected:", socket.id);
  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});
sequelize.sync().then(() => {
  console.log("✅ Database synced");
});


httpServer.listen(4000, () => {
  console.log("✅ Server running on http://localhost:4000");
});
