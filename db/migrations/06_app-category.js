const { DataTypes } = require('sequelize');

const up = async (query) => {
  await query.sequelize.transaction(async (transaction) => {
    const fields = await query.describeTable('apps', { transaction });
    if (fields.category) return;

    await query.addColumn('apps', 'category', {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: '',
    }, { transaction });
  });
};

const down = (query) => query.removeColumn('apps', 'category');

module.exports = { up, down };
