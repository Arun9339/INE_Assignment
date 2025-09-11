import Board from "../models/Board.js";
import Audit from "../models/Audit.js";

// Create a new board
export const createBoard = async (req, res) => {
  try {
    const board = await Board.create({ title: req.body.title });

    await Audit.create({
      action: "create_board",
      entity: "Board",
      entityId: board.id,
      user: "Arun",
    });

    res.json(board);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Get all boards
export const getBoards = async (req, res) => {
  try {
    const boards = await Board.findAll();
    res.json(boards);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
