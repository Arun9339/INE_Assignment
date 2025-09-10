import { DataTypes } from "sequelize";
import sequelize from "../db.js";
import Board from "./Board.js";

const Column = sequelize.define("Column", {
  title: {
    type: DataTypes.STRING,
    allowNull: false
  }
});

Board.hasMany(Column, { onDelete: "CASCADE" });
Column.belongsTo(Board);

export default Column;
