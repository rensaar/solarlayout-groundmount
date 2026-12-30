/** The most lines of code, without comments and blank lines, and the most paths through 1 function. */
const MOST = { lines: 150, complexity: 20 };

const rules = ({ lines, complexity }) => ({
  "max-lines-per-function": [
    "error",
    { max: lines, skipBlankLines: true, skipComments: true },
  ],
  complexity: ["error", complexity],
});

/**
 * How large a function may be, for the ESLint configs of web and packages/ui
 * (issue 234). A long function gets copied, and then grows.
 *
 * `today` lists the files with a function that was larger when the limit came:
 * the size of its largest one is that file's own limit. A number there only
 * goes down: lower it in the pull request that makes the function smaller, and
 * take the file off the list once it is under the limit. Never raise a number
 * or add a file. Divide a function where the product has a name for the parts,
 * not only to get below the limit.
 */
export const functionLimits = (files, today) => [
  {
    files,
    // A test's `describe` holds all its cases, and is no function to read.
    ignores: ["**/*.test.{ts,tsx}"],
    rules: rules(MOST),
  },
  ...Object.entries(today).map(([file, size]) => ({
    files: [file],
    rules: rules({ ...MOST, ...size }),
  })),
];
