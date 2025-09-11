import { Router } from "express";
import { createColumn, getColumnsByBoard } from "../controllers/columnController.js";

const router = Router();

// Create a new column
router.post("/", createColumn);

// Get all columns for a specific board
router.get("/board/:id", getColumnsByBoard);

export default router;
