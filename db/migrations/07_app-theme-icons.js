const { DataTypes } = require('sequelize');

const columns = ['iconLight', 'iconDark'];

const up = (query) =>
  query.sequelize.transaction(async (transaction) => {
    const fields = await query.describeTable('apps', { transaction });

    for (const column of columns.filter((name) => !fields[name])) {
      await query.addColumn('apps', column, {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: '',
      }, { transaction });
    }
  });

const down = (query) =>
  query.sequelize.transaction(async (transaction) => {
    for (const column of columns) {
      await query.removeColumn('apps', column, { transaction });
    }
  });

module.exports = { up, down };
