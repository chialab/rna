import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The tests of the tests panel: not `*.test.js`, which the tests of the repository would run.
export default {
    cacheDir: join(tmpdir(), 'workbench-tests-fixture'),
    test: { include: ['tests/**/*.check.js'] },
};
