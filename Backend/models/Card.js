import { DataTypes } from "sequelize";
import sequelize from "../db.js";
import Column from "./Column.js";

const Card = sequelize.define("Card", {
  title: DataTypes.STRING,
  description: DataTypes.TEXT,
  assignee: DataTypes.STRING
});

Column.hasMany(Card, { onDelete: "CASCADE" });
Card.belongsTo(Column);

export default Card;
