import Audit from "../models/Audit.js";

// Get all audits (latest first)
export const getAudits = async (req, res) => {
  try {
    const audits = await Audit.findAll({
      order: [["timestamp", "DESC"]],
    });
    res.json(audits);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
