// server.js
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import dotenv from "dotenv";
import Redis from "ioredis";
// import { createAdapter } from "@socket.io/redis-adapter";
import { Op } from "sequelize";

import sequelize from "./db.js";
import Board from "./models/Board.js";
import Column from "./models/Column.js";
import Card from "./models/Card.js";
import Audit from "./models/Audit.js";
import boardRoutes from "./routes/boardRoutes.js";
import columnRoutes from "./routes/columnRoutes.js";
import cardRoutes from "./routes/cardRoutes.js";
import auditRoutes from "./routes/auditRoutes.js";

dotenv.config();

const app = express();
const httpServer = createServer(app);






app.use("/boards", boardRoutes);
app.use("/columns", columnRoutes);
app.use("/cards", cardRoutes);
app.use("/audits", auditRoutes);

import { createAdapter } from "@socket.io/redis-adapter";

// Configure Socket.IO — CORS open for dev; restrict in prod
const io = new Server(httpServer, {
  cors: {
    origin: "*",
  },
});

// Optional Upstash Redis adapter (recommended for multi-instance)
const upstashUrl = process.env.UPSTASH_REDIS_URL || null;
let redisPub = null;
let redisSub = null;
if (upstashUrl) {
  try {
    redisPub = new Redis(upstashUrl);
    redisSub = redisPub.duplicate();
    io.adapter(createAdapter(redisPub, redisSub));
    console.log("✅ Socket.IO Redis adapter configured (Upstash)");
  } catch (err) {
    console.warn("⚠️ Failed to configure Upstash Redis adapter:", err.message);
    redisPub = null;
    redisSub = null;
  }
} else {
  console.log("⚠️ UPSTASH_REDIS_URL not set — running Socket.IO without Redis adapter");
}

// Middleware
app.use(cors());
app.use(express.json());

// Attach io to app so routes can use it
app.set("io", io);

/* ===========================
   Helpers
   =========================== */

function success(res, data, status = 200) {
  return res.status(status).json({ success: true, data });
}
function failure(res, message, status = 400) {
  return res.status(status).json({ success: false, error: message });
}

// Presence helpers (very lightweight, uses redis if available)
const presenceKeyFor = (boardId) => `board:${boardId}:presence`;

/**
 * trackPresence(boardId, userId, socketId)
 * removePresence(boardId, userId, socketId)
 * getPresence(boardId) => array of userIds
 *
 * This implementation stores:
 * - a set `board:<boardId>:users` (members = userIds)
 * - per-user set `board:<boardId>:user:<userId>` containing socketIds
 *
 * If redis isn't configured, presence is not persisted (no-op).
 */
async function trackPresence(boardId, userId, socketId) {
  if (!redisPub) return;
  const usersKey = presenceKeyFor(boardId);
  const userSocketsKey = `${usersKey}:user:${userId}`;
  await redisPub.sadd(usersKey, userId);
  await redisPub.sadd(userSocketsKey, socketId);
  // optional TTL to auto-expire stale keys
  await redisPub.expire(userSocketsKey, 60 * 60 * 24);
}

async function removePresence(boardId, userId, socketId) {
  if (!redisPub) return;
  const usersKey = presenceKeyFor(boardId);
  const userSocketsKey = `${usersKey}:user:${userId}`;
  await redisPub.srem(userSocketsKey, socketId);
  const remaining = await redisPub.scard(userSocketsKey);
  if (remaining === 0) {
    await redisPub.del(userSocketsKey);
    await redisPub.srem(usersKey, userId);
  }
}

async function getPresence(boardId) {
  if (!redisPub) return [];
  const usersKey = presenceKeyFor(boardId);
  const userIds = await redisPub.smembers(usersKey);
  return userIds; // array of userId strings; hydrate on client if needed
}

/* ===========================
   ROUTES
   =========================== */

// Test
app.get("/", (req, res) => {
  res.send("Server is running with Sequelize + Supabase Postgres!");
});

/* ----- Boards ----- */

// create board
app.post("/boards", async (req, res) => {
  try {
    const board = await Board.create({ title: req.body.title });

    await Audit.create({
      action: "create_board",
      entity: "Board",
      entityId: board.id,
      user: "Arun",
      after: board.toJSON(),
    });

    // emit globally (or you may want to only send to users who should see it)
    req.app.get("io").emit("board_created", board);

    return success(res, board, 201);
  } catch (err) {
    console.error("POST /boards error:", err);
    return failure(res, err.message);
  }
});

// list boards
app.get("/boards", async (req, res) => {
  try {
    const boards = await Board.findAll();
    return success(res, boards);
  } catch (err) {
    console.error("GET /boards error:", err);
    return failure(res, err.message, 500);
  }
});

// update board
app.put("/boards/:id", async (req, res) => {
  try {
    const board = await Board.findByPk(req.params.id);
    if (!board) return failure(res, "Board not found", 404);

    const before = board.toJSON();
    await board.update({ title: req.body.title });

    await Audit.create({
      action: "update_board",
      entity: "Board",
      entityId: board.id,
      user: "Arun",
      before,
      after: board.toJSON(),
    });

    // notify clients who joined the board room
    req.app.get("io").to(`board:${board.id}`).emit("board_updated", board);

    return success(res, board);
  } catch (err) {
    console.error("PUT /boards/:id error:", err);
    return failure(res, err.message, 500);
  }
});

// delete board
app.delete("/boards/:id", async (req, res) => {
  try {
    const board = await Board.findByPk(req.params.id);
    if (!board) return failure(res, "Board not found", 404);

    await board.destroy();

    await Audit.create({
      action: "delete_board",
      entity: "Board",
      entityId: board.id,
      user: "Arun",
      before: board.toJSON(),
    });

    // broadcast globally that the board was removed (clients can clean up)
    req.app.get("io").emit("board_deleted", { boardId: board.id });

    return success(res, { id: board.id });
  } catch (err) {
    console.error("DELETE /boards/:id error:", err);
    return failure(res, err.message, 500);
  }
});

/* ----- Columns ----- */

// create column
app.post("/columns", async (req, res) => {
  try {
    const column = await Column.create({
      title: req.body.title,
      board_id: req.body.board_id,
      position: req.body.position ?? 0,
    });

    await Audit.create({
      action: "create_column",
      entity: "Column",
      entityId: column.id,
      user: "Arun",
      after: column.toJSON(),
    });

    // emit to board room so only watchers of the board receive it
    req.app.get("io").to(`board:${column.board_id}`).emit("column_created", column);

    return success(res, column, 201);
  } catch (err) {
    console.error("POST /columns error:", err);
    return failure(res, err.message);
  }
});

// list columns for board
app.get("/boards/:id/columns", async (req, res) => {
  try {
    const columns = await Column.findAll({
      where: { board_id: req.params.id },
      order: [["position", "ASC"]],
    });
    return success(res, columns);
  } catch (err) {
    console.error("GET /boards/:id/columns error:", err);
    return failure(res, err.message, 500);
  }
});

// move/reorder column
// body: { toPosition: <int> }
app.post("/columns/:id/move", async (req, res) => {
  const columnId = req.params.id;
  const toPosition = req.body.toPosition;
  const t = await sequelize.transaction();
  try {
    const column = await Column.findByPk(columnId, { transaction: t });
    if (!column) {
      await t.rollback();
      return failure(res, "Column not found", 404);
    }

    const boardId = column.board_id;
    const fromPos = column.position;

    if (toPosition === undefined || toPosition === null) {
      await t.rollback();
      return failure(res, "toPosition is required", 400);
    }

    const max = await Column.max("position", { where: { board_id: boardId }, transaction: t });
    const maxPos = Number.isFinite(max) ? max : 0;
    const finalToPos = Math.max(0, Math.min(toPosition, maxPos));

    if (finalToPos === fromPos) {
      await t.rollback();
      return success(res, column); // no-op
    }

    if (finalToPos < fromPos) {
      // shift columns in range [finalToPos, fromPos-1] up by 1
      await Column.update(
        { position: sequelize.literal("position + 1") },
        {
          where: {
            board_id: boardId,
            position: { [Op.gte]: finalToPos, [Op.lt]: fromPos },
          },
          transaction: t,
        }
      );
    } else {
      // shift columns in range (fromPos, finalToPos] down by 1
      await Column.update(
        { position: sequelize.literal("position - 1") },
        {
          where: {
            board_id: boardId,
            position: { [Op.gt]: fromPos, [Op.lte]: finalToPos },
          },
          transaction: t,
        }
      );
    }

    await column.update({ position: finalToPos }, { transaction: t });

    await Audit.create(
      {
        action: "move_column",
        entity: "Column",
        entityId: columnId,
        user: "Arun",
        before: { position: fromPos },
        after: { position: finalToPos },
      },
      { transaction: t }
    );

    await t.commit();

    const updatedColumn = await Column.findByPk(columnId);
    io.to(`board:${boardId}`).emit("column_moved", {
      columnId,
      from: fromPos,
      to: finalToPos,
      column: updatedColumn,
    });

    return success(res, updatedColumn);
  } catch (err) {
    await t.rollback();
    console.error("POST /columns/:id/move error:", err);
    return failure(res, err.message, 500);
  }
});

/* ----- Cards ----- */

// create card
app.post("/cards", async (req, res) => {
  try {
    const card = await Card.create({
      title: req.body.title,
      description: req.body.description,
      assignee: req.body.assignee,
      column_id: req.body.column_id,
      position: req.body.position ?? 0,
      labels: req.body.labels ?? [],
      dueDate: req.body.dueDate ?? null,
    });

    await Audit.create({
      action: "create_card",
      entity: "Card",
      entityId: card.id,
      user: "Arun",
      after: card.toJSON(),
    });

    // emit to board watchers
    // need board id — fetch column to know board
    const column = await Column.findByPk(card.column_id);
    const boardId = column?.board_id ?? null;
    if (boardId) req.app.get("io").to(`board:${boardId}`).emit("card_created", card);
    else req.app.get("io").emit("card_created", card);

    return success(res, card, 201);
  } catch (err) {
    console.error("POST /cards error:", err);
    return failure(res, err.message);
  }
});

// list cards in a column
app.get("/columns/:id/cards", async (req, res) => {
  try {
    const cards = await Card.findAll({ where: { column_id: req.params.id }, order: [["position", "ASC"]] });
    return success(res, cards);
  } catch (err) {
    console.error("GET /columns/:id/cards error:", err);
    return failure(res, err.message, 500);
  }
});

// update card (generic)
app.put("/cards/:id", async (req, res) => {
  try {
    const card = await Card.findByPk(req.params.id);
    if (!card) return failure(res, "Card not found", 404);

    const before = card.toJSON();
    await card.update(req.body);

    await Audit.create({
      action: "update_card",
      entity: "Card",
      entityId: card.id,
      user: "Arun",
      before,
      after: card.toJSON(),
    });

    // determine board id to scope emit
    const column = await Column.findByPk(card.column_id);
    const boardId = column?.board_id ?? null;
    if (boardId) io.to(`board:${boardId}`).emit("card_updated", card);
    else io.emit("card_updated", card);

    return success(res, card);
  } catch (err) {
    console.error("PUT /cards/:id error:", err);
    return failure(res, err.message, 500);
  }
});

// delete card
app.delete("/cards/:id", async (req, res) => {
  try {
    const card = await Card.findByPk(req.params.id);
    if (!card) return failure(res, "Card not found", 404);

    const before = card.toJSON();
    await card.destroy();

    await Audit.create({
      action: "delete_card",
      entity: "Card",
      entityId: req.params.id,
      user: "Arun",
      before,
    });

    // emit scoped delete
    const column = await Column.findByPk(card.column_id);
    const boardId = column?.board_id ?? null;
    if (boardId) io.to(`board:${boardId}`).emit("card_deleted", { id: req.params.id });
    else io.emit("card_deleted", { id: req.params.id });

    return success(res, { id: req.params.id });
  } catch (err) {
    console.error("DELETE /cards/:id error:", err);
    return failure(res, err.message, 500);
  }
});

// move card (transactional reorder + move between columns)
// POST /cards/:id/move { toColumnId, toPosition }
app.post("/cards/:id/move", async (req, res) => {
  const cardId = req.params.id;
  const { toColumnId, toPosition } = req.body;
  const t = await sequelize.transaction();
  try {
    const card = await Card.findByPk(cardId, { transaction: t });
    if (!card) {
      await t.rollback();
      return failure(res, "Card not found", 404);
    }

    const fromColumnId = card.column_id;
    const fromPos = card.position;

    if (!toColumnId) {
      await t.rollback();
      return failure(res, "toColumnId is required", 400);
    }

    const destColumn = await Column.findByPk(toColumnId, { transaction: t });
    if (!destColumn) {
      await t.rollback();
      return failure(res, "Destination column not found", 404);
    }

    const destMax = await Card.max("position", { where: { column_id: toColumnId }, transaction: t });
    const destMaxPos = Number.isFinite(destMax) ? destMax : -1;
    let finalToPos;
    if (toPosition === undefined || toPosition === null) finalToPos = destMaxPos + 1;
    else finalToPos = Math.max(0, Math.min(toPosition, destMaxPos + 1));

    if (fromColumnId === toColumnId) {
      // reordering inside same column
      if (finalToPos === fromPos) {
        await t.rollback();
        return success(res, card);
      }
      if (finalToPos < fromPos) {
        // shift up
        await Card.update(
          { position: sequelize.literal("position + 1") },
          {
            where: {
              column_id: fromColumnId,
              position: { [Op.gte]: finalToPos, [Op.lt]: fromPos },
            },
            transaction: t,
          }
        );
      } else {
        // shift down
        await Card.update(
          { position: sequelize.literal("position - 1") },
          {
            where: {
              column_id: fromColumnId,
              position: { [Op.gt]: fromPos, [Op.lte]: finalToPos },
            },
            transaction: t,
          }
        );
      }

      await card.update({ position: finalToPos }, { transaction: t });
    } else {
      // moving across columns
      // shrink gap in source
      await Card.update(
        { position: sequelize.literal("position - 1") },
        { where: { column_id: fromColumnId, position: { [Op.gt]: fromPos } }, transaction: t }
      );

      // make room in dest
      await Card.update(
        { position: sequelize.literal("position + 1") },
        { where: { column_id: toColumnId, position: { [Op.gte]: finalToPos } }, transaction: t }
      );

      await card.update({ column_id: toColumnId, position: finalToPos }, { transaction: t });
    }

    const updatedCard = await Card.findByPk(cardId, { transaction: t });

    await Audit.create(
      {
        action: "move_card",
        entity: "Card",
        entityId: cardId,
        user: "Arun",
        before: { column_id: fromColumnId, position: fromPos },
        after: { column_id: updatedCard.column_id, position: updatedCard.position },
      },
      { transaction: t }
    );

    await t.commit();

    // emit to board room
    const boardId = destColumn.board_id;
    io.to(`board:${boardId}`).emit("card_moved", {
      cardId,
      fromColumnId,
      toColumnId,
      position: updatedCard.position,
      card: updatedCard,
    });

    return success(res, updatedCard);
  } catch (err) {
    await t.rollback();
    console.error("POST /cards/:id/move error:", err);
    return failure(res, err.message, 500);
  }
});

/* ----- Audits ----- */

app.get("/audits", async (req, res) => {
  try {
    const audits = await Audit.findAll({ order: [["timestamp", "DESC"]] });
    return success(res, audits);
  } catch (err) {
    console.error("GET /audits error:", err);
    return failure(res, err.message, 500);
  }
});

/* ===========================
   SOCKET.IO: rooms & presence
   =========================== */

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // clients should send: socket.emit('join_board', { boardId, userId })
  socket.on("join_board", async (payload) => {
    try {
      const boardId = typeof payload === "object" ? payload.boardId || payload.board_id : payload;
      const userId = typeof payload === "object" ? payload.userId || payload.user : null;
      if (!boardId) return;
      socket.join(`board:${boardId}`);
      console.log(`${socket.id} joined board:${boardId}`);
      if (userId && redisPub) {
        await trackPresence(boardId, userId, socket.id);
        const presence = await getPresence(boardId);
        io.to(`board:${boardId}`).emit("presence_update", presence);
      }
    } catch (err) {
      console.warn("join_board error:", err.message);
    }
  });

  socket.on("leave_board", async (payload) => {
    try {
      const boardId = typeof payload === "object" ? payload.boardId || payload.board_id : payload;
      const userId = typeof payload === "object" ? payload.userId || payload.user : null;
      if (!boardId) return;
      socket.leave(`board:${boardId}`);
      console.log(`${socket.id} left board:${boardId}`);
      if (userId && redisPub) {
        await removePresence(boardId, userId, socket.id);
        const presence = await getPresence(boardId);
        io.to(`board:${boardId}`).emit("presence_update", presence);
      }
    } catch (err) {
      console.warn("leave_board error:", err.message);
    }
  });

  socket.on("disconnecting", async () => {
    // remove from presence sets for all boards this socket was in
    try {
      const rooms = Array.from(socket.rooms).filter((r) => r.startsWith("board:"));
      for (const room of rooms) {
        const boardId = room.split(":")[1];
        // we don't know userId here — if you pass userId on join and store socket->user mapping in memory, remove it here
        // best-effort: clients should call leave_board before disconnect
        if (redisPub) {
          // We can't remove presence reliably without userId; skip
          const presence = await getPresence(boardId);
          io.to(`board:${boardId}`).emit("presence_update", presence);
        }
      }
    } catch (err) {
      console.warn("disconnecting handler error:", err.message);
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

/* ===========================
   SERVER START
   =========================== */

sequelize
  .authenticate()
  .then(() => {
    console.log("✅ Database connected");
    // NOTE: alter: true will attempt to change table schemas — use only in dev
    return sequelize.sync({ alter: true });
  })
  .then(() => {
    const PORT = process.env.PORT || 4000;
    httpServer.listen(PORT, () => {
      console.log(`✅ Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ Database connection failed:", err);
  });
