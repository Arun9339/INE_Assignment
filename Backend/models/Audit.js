// models/Audit.js
import { DataTypes } from "sequelize";
import sequelize from "../db.js";

const Audit = sequelize.define("Audit", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  action: { type: DataTypes.STRING, allowNull: false },
  entity: { type: DataTypes.STRING, allowNull: false },
  entityId: { type: DataTypes.STRING, allowNull: false },
  user: { type: DataTypes.STRING, allowNull: true },
  before: { type: DataTypes.JSON, allowNull: true },
  after: { type: DataTypes.JSON, allowNull: true },
  timestamp: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
});

export default Audit;
