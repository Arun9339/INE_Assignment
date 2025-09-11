import { Router } from "express";
import { 
  createCard, 
  updateCard, 
  deleteCard, 
  getCardsByColumn 
} from "../controllers/cardController.js";

const router = Router();

// Create a new card in a column
router.post("/", createCard);

// Update a card
router.put("/:id", updateCard);

// Delete a card
router.delete("/:id", deleteCard);

// Get all cards in a column
router.get("/column/:id", getCardsByColumn);

export default router;
