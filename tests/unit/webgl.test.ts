import { describe, expect, it } from 'vitest';
import { isWebGLAvailable } from '../../src/utils/webgl';

describe('isWebGLAvailable', () => {
  it('returns a boolean without throwing (jsdom has no WebGL)', () => {
    expect(typeof isWebGLAvailable()).toBe('boolean');
  });
});
