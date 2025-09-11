import Card from "../models/Card.js";
import Audit from "../models/Audit.js";

// Create a new card
export const createCard = async (req, res) => {
  try {
    const card = await Card.create({
      title: req.body.title,
      description: req.body.description,
      assignee: req.body.assignee,
      column_id: req.body.column_id,
    });

    await Audit.create({
      action: "create_card",
      entity: "Card",
      entityId: card.id,
      user: "Arun",
    });

    res.json(card);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Update a card
export const updateCard = async (req, res) => {
  try {
    const card = await Card.findByPk(req.params.id);
    if (!card) return res.status(404).json({ error: "Card not found" });

    await card.update(req.body);

    await Audit.create({
      action: "update_card",
      entity: "Card",
      entityId: card.id,
      user: "Arun",
    });

    res.json(card);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Delete a card
export const deleteCard = async (req, res) => {
  try {
    const card = await Card.findByPk(req.params.id);
    if (!card) return res.status(404).json({ error: "Card not found" });

    await card.destroy();

    await Audit.create({
      action: "delete_card",
      entity: "Card",
      entityId: req.params.id,
      user: "Arun",
    });

    res.json({ message: "Card deleted" });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Get all cards in a column
export const getCardsByColumn = async (req, res) => {
  try {
    const cards = await Card.findAll({
      where: { column_id: req.params.id },
    });
    res.json(cards);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
