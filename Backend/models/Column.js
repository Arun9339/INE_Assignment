// models/Column.js
import { DataTypes } from "sequelize";
import sequelize from "../db.js";
import Board from "./Board.js";

const Column = sequelize.define("Column", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  title: { type: DataTypes.STRING, allowNull: false },
  position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
});

Board.hasMany(Column, { foreignKey: "board_id" });
Column.belongsTo(Board, { foreignKey: "board_id" });

export default Column;
