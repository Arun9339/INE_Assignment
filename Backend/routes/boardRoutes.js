import { Router } from "express";
import { createBoard, getBoards } from "../controllers/boardController.js";

const router = Router();

// Create a new board
router.post("/", createBoard);

// Get all boards
router.get("/", getBoards);

export default router;
