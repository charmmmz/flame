const appFields = ({ body, files }) => {
  const fields = { ...body };

  for (const name of ['icon', 'iconLight', 'iconDark']) {
    const file = files?.[name]?.[0];
    if (file) {
      fields[name] = file.filename;
    } else if (typeof fields[name] === 'string') {
      fields[name] = fields[name].trim();
    }
  }

  return fields;
};

module.exports = appFields;
