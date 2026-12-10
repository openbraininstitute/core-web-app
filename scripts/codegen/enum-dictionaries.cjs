const { isEnumType } = require('graphql');

const pascalCase = (value) =>
  value.toLowerCase().replace(/(?:^|_)([a-z0-9])/g, (_, letter) => letter.toUpperCase());

module.exports = {
  plugin(schema) {
    return Object.values(schema.getTypeMap())
      .filter((type) => isEnumType(type) && !type.name.startsWith('__'))
      .map((type) => {
        const entries = type
          .getValues()
          .map((value) => `  ${pascalCase(value.name)}: '${value.name}',`);
        return `export const ${type.name} = {\n${entries.join('\n')}\n} as const;\n`;
      })
      .join('\n');
  },
};
