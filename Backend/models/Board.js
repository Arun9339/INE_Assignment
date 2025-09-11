import { DataTypes } from "sequelize";
import sequelize from "../db.js";

const Board = sequelize.define("Board", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  title: { 
    type: DataTypes.STRING, 
    allowNull: false 
  },
  // Optional: track who created the board
  owner: { 
    type: DataTypes.STRING, 
    allowNull: true 
  },
  // Optional: timestamps help with audit/logging
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  updatedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  }
});

export default Board;
