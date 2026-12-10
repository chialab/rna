// The stories of the tests of the tests panel: their `vitest` fields list the test files.
export default { title: 'Tests/Math', vitest: './pkg/math.check.js' };

export const Sum = { vitest: ['./root.check.js', './missing.check.js'] };

export const Outside = { vitest: './outside.js' };

export const Plain = {};
