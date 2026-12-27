import ts from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  ...ts.configs.recommended,
  {
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: reactHooks.configs.recommended.rules,
  },
];
