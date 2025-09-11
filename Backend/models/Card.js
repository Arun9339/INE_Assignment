// models/Card.js
import { DataTypes } from "sequelize";
import sequelize from "../db.js";
import Column from "./Column.js";

const Card = sequelize.define("Card", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  title: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  assignee: { type: DataTypes.STRING, allowNull: true },
  labels: { type: DataTypes.ARRAY(DataTypes.STRING), defaultValue: [] },
  dueDate: { type: DataTypes.DATE, allowNull: true },
  position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },

  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
});

Column.hasMany(Card, { foreignKey: "column_id" });
Card.belongsTo(Column, { foreignKey: "column_id" });

export default Card;
