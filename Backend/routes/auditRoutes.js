import { Router } from "express";
import { getAudits } from "../controllers/auditController.js";

const router = Router();

// Get all audit logs
router.get("/", getAudits);

export default router;
