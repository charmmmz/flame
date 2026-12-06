const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');
const categories = require('../client/src/components/Apps/app-categories.json');

const App = sequelize.define(
  'App',
  {
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    url: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    icon: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'cancel',
    },
    iconLight: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: '',
    },
    iconDark: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: '',
    },
    isPinned: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    orderId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: null,
    },
    isPublic: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 1,
    },
    description: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: '',
    },
    category: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: '',
      validate: {
        isIn: [['', ...categories.map(({ id }) => id)]],
      },
    },
  },
  {
    tableName: 'apps',
  }
);

module.exports = App;
