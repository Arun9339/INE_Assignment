import { DataTypes } from "sequelize";
import sequelize from "../db.js";

const Board = sequelize.define("Board", {
  title: {
    type: DataTypes.STRING,
    allowNull: false
  }
});

export default Board;
