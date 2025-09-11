import Column from "../models/Column.js";
import Audit from "../models/Audit.js";

// Create a new column
export const createColumn = async (req, res) => {
  try {
    const column = await Column.create({
      title: req.body.title,
      board_id: req.body.board_id,
    });

    await Audit.create({
      action: "create_column",
      entity: "Column",
      entityId: column.id,
      user: "Arun",
    });

    res.json(column);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Get all columns for a board
export const getColumnsByBoard = async (req, res) => {
  try {
    const columns = await Column.findAll({
      where: { board_id: req.params.id },
    });
    res.json(columns);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
