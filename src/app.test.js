const { test, describe } = require('node:test');
const assert = require('node:assert');

describe('Task API module', () => {
  test('app exports an express application', () => {
    const app = require('./app');
    assert.ok(app);
    assert.strictEqual(typeof app.listen, 'function');
  });
});
