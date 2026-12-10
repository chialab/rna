import config from './vitest.config.js';

// The config of the test of the close of Vitest: its server marks its close.
export default {
    ...config,
    plugins: [
        {
            name: 'csf-tests-closed',
            closeBundle() {
                globalThis.__csfTestsClosed = true;
            },
        },
    ],
};
